"""Narrow per-run credentials let the isolated Office graph use Northstar's account routing."""

import hashlib
import json
import secrets
import time

import httpx
from fastapi import APIRouter, HTTPException, Request
from fastapi.responses import JSONResponse, StreamingResponse

from risk_dashboard.modules.learning.research.credentials import active_provider, execution_key
from risk_dashboard.platform.ai_runtime.local_gateway import (
    bearer,
    local_models,
    local_url,
    model_name,
)
from risk_dashboard.platform.database import open_db

router = APIRouter()
COMPAT = {
    "openai": "https://api.openai.com/v1",
    "gemini": "https://generativelanguage.googleapis.com/v1beta/openai",
    "anthropic": "https://api.anthropic.com/v1",
}


async def personal_models(owner, provider):
    """Read only the activated vendor's chat catalog; never share it across accounts."""
    key = execution_key(owner, provider)
    if provider == "gemini":
        url = "https://generativelanguage.googleapis.com/v1beta/models"
        headers, params = {"x-goog-api-key": key}, {"pageSize": 1000}
    elif provider == "anthropic":
        url = "https://api.anthropic.com/v1/models"
        headers, params = {"x-api-key": key, "anthropic-version": "2023-06-01"}, {"limit": 1000}
    else:
        url = "https://api.openai.com/v1/models"
        headers, params = bearer(key), {}
    found = set()
    async with httpx.AsyncClient(trust_env=False, timeout=12) as client:
        for _ in range(8):
            response = await client.get(url, headers=headers, params=params)
            response.raise_for_status()
            page = response.json()
            for row in page["models" if provider == "gemini" else "data"]:
                if provider == "gemini":
                    name = row["name"].removeprefix("models/")
                    if "generateContent" not in row.get("supportedGenerationMethods", []):
                        continue
                else:
                    name = row["id"]
                if not name.startswith(
                    {"gemini": "gemini-", "openai": "gpt-", "anthropic": "claude-"}[provider]
                ):
                    continue
                if any(
                    part in name
                    for part in (
                        "image",
                        "audio",
                        "embedding",
                        "realtime",
                        "tts",
                        "live",
                        "computer-use",
                        "healthcare",
                    )
                ):
                    continue
                found.add(name)
            if provider == "gemini" and page.get("nextPageToken"):
                params["pageToken"] = page["nextPageToken"]
            elif provider == "anthropic" and page.get("has_more") and page.get("last_id"):
                params["after_id"] = page["last_id"]
            else:
                break
    return sorted(found, key=lambda name: (name != model_name(provider), name))


async def models_for(owner, provider):
    if active_provider(owner) != provider:
        raise HTTPException(409, "Dịch vụ AI đã đổi. Mở lại cửa sổ tạo phiên.")
    label = "Gateway local" if provider == "local" else provider
    try:
        ids = (
            await local_models() if provider == "local" else await personal_models(owner, provider)
        )
    except httpx.HTTPStatusError as exc:
        raise HTTPException(
            503, f"{label} trả HTTP {exc.response.status_code}. Kiểm tra xác thực dịch vụ."
        ) from None
    except (httpx.HTTPError, ValueError, OSError, KeyError, TypeError) as exc:
        raise HTTPException(503, f"Chưa tải được danh sách model từ {label}.") from exc
    if not ids:
        raise HTTPException(503, f"{label} chưa cung cấp model phù hợp.")
    return ids


def mint(owner, provider, models):
    token = secrets.token_urlsafe(36)
    digest = hashlib.sha256(token.encode()).hexdigest()
    with open_db() as db:
        db.execute("DELETE FROM office_model_grants WHERE expires<=?", (time.time(),))
        db.execute(
            "INSERT INTO office_model_grants VALUES (?,?,?,?,?)",
            (digest, owner, provider, json.dumps(sorted(set(models))), time.time() + 7200),
        )
    return token


def revoke(token):
    with open_db() as db:
        db.execute(
            "DELETE FROM office_model_grants WHERE digest=?",
            (hashlib.sha256(token.encode()).hexdigest(),),
        )


@router.post("/llm/v1/responses", include_in_schema=False)
@router.post("/llm/v1/chat/completions", include_in_schema=False)
async def office_completion(request: Request):
    scheme, _, token = request.headers.get("authorization", "").partition(" ")
    if scheme.lower() != "bearer":
        raise HTTPException(401, "Cần quyền gọi model Office.")
    if len(token) != 48:
        raise HTTPException(401, "Phiên model Office không hợp lệ.")
    with open_db() as db:
        grant = db.execute(
            "SELECT owner,provider,models FROM office_model_grants WHERE digest=? AND expires>?",
            (hashlib.sha256(token.encode()).hexdigest(), time.time()),
        ).fetchone()
    if grant is None:
        raise HTTPException(401, "Phiên model Office đã hết hạn.")
    data = bytearray()
    async for chunk in request.stream():
        if len(data) + len(chunk) > 2 * 1024 * 1024:
            raise HTTPException(413, "Ngữ cảnh Office quá dài.")
        data.extend(chunk)
    try:
        body = json.loads(data)
    except ValueError:
        raise HTTPException(422, "JSON không hợp lệ.") from None
    responses = request.url.path.endswith("/responses")
    if (
        not isinstance(body, dict)
        or body.get("model") not in json.loads(grant["models"])
        or not isinstance(
            body.get("input") if responses else body.get("messages"),
            (list, str) if responses else list,
        )
    ):
        raise HTTPException(422, "Model hoặc hội thoại không thuộc phiên này.")
    provider = grant["provider"]
    if provider != "local" and active_provider(grant["owner"]) != provider:
        # Disabling a key takes effect for the next turn of the graph as well.
        provider = "local"
        body["model"] = model_name("local")
    try:
        key = execution_key(grant["owner"], provider)
        base = local_url() if provider == "local" else COMPAT[provider]
    except (ValueError, OSError) as exc:
        raise HTTPException(503, "Chưa mở được cấu hình model của phiên.") from exc
    client = httpx.AsyncClient(
        timeout=httpx.Timeout(120, connect=8), trust_env=False, follow_redirects=False
    )
    try:
        if responses and provider not in {"local", "openai"}:
            await client.aclose()
            raise HTTPException(422, "Dịch vụ này cần giao thức Chat Completions.")
        outbound = client.build_request(
            "POST",
            base + ("/responses" if responses else "/chat/completions"),
            headers=bearer(key),
            json=body,
        )
        res = await client.send(outbound, stream=True)
    except httpx.HTTPError:
        await client.aclose()
        raise HTTPException(503, "Không kết nối được dịch vụ AI của Office.") from None
    if not res.is_success:
        await res.aclose()
        await client.aclose()
        return JSONResponse(
            {"error": {"message": f"Dịch vụ AI {provider} trả HTTP {res.status_code}."}},
            status_code=res.status_code if res.status_code >= 400 else 502,
        )

    async def output():
        try:
            async for chunk in res.aiter_bytes():
                yield chunk
        finally:
            await res.aclose()
            await client.aclose()

    return StreamingResponse(
        output(),
        media_type=res.headers.get("content-type", "application/json"),
        headers={"Cache-Control": "no-store"},
    )
