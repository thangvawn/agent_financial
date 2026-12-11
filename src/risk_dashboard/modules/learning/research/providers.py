"""Fixed provider endpoints: the selected account's credential only goes to its issuer."""

import json

from risk_dashboard.modules.learning.application.model_config import OPENAI_URL
from risk_dashboard.platform.ai_runtime.local_gateway import bearer, local_url


async def generate(client, provider, key, model, system, prompt):
    if provider in {"local", "openai"}:
        return await client.post(
            local_url() + "/chat/completions" if provider == "local" else OPENAI_URL,
            headers=bearer(key),
            json={
                "model": model,
                "response_format": {"type": "json_object"},
                "messages": [
                    {"role": "system", "content": system},
                    {"role": "user", "content": prompt},
                ],
            },
        )
    if provider == "gemini":
        url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"
        return await client.post(
            url,
            headers={"x-goog-api-key": key},
            json={
                "systemInstruction": {"parts": [{"text": system}]},
                "contents": [{"role": "user", "parts": [{"text": prompt}]}],
                "generationConfig": {"responseMimeType": "application/json"},
            },
        )
    if provider == "anthropic":
        return await client.post(
            "https://api.anthropic.com/v1/messages",
            headers={"x-api-key": key, "anthropic-version": "2023-06-01"},
            json={
                "model": model,
                "system": system,
                "max_tokens": 8192,
                "messages": [{"role": "user", "content": prompt}],
            },
        )
    raise ValueError("Dịch vụ AI không được hỗ trợ.")


def decode(provider, data):
    if provider in {"local", "openai"}:
        return json.loads(data["choices"][0]["message"]["content"]), data.get("usage") or {}
    if provider == "gemini":
        parts = data["candidates"][0]["content"]["parts"]
        text = "".join(p.get("text", "") for p in parts if not p.get("thought"))
        meta = data.get("usageMetadata") or {}
        usage = {
            "prompt_tokens": meta.get("promptTokenCount", 0),
            "completion_tokens": meta.get("candidatesTokenCount", 0)
            + meta.get("thoughtsTokenCount", 0),
        }
    elif provider == "anthropic":
        text = "".join(p["text"] for p in data["content"] if p.get("type") == "text").strip()
        if text.startswith("```json\n") and text.endswith("```"):
            text = text[8:-3]
        meta = data.get("usage") or {}
        usage = {
            "prompt_tokens": meta.get("input_tokens", 0),
            "completion_tokens": meta.get("output_tokens", 0),
        }
    else:
        raise ValueError("Dịch vụ AI không được hỗ trợ.")
    return json.loads(text), usage


async def account_json(owner, system, prompt, *, history=()):
    """One JSON response for a Simulation Lab task, using the account's active route."""
    import httpx

    from risk_dashboard.platform.ai_runtime.local_gateway import model_name

    from .credentials import active_provider, execution_key

    provider = active_provider(owner) if owner else "local"
    model = model_name(provider)
    if history:
        prompt = json.dumps(
            {"history": list(history), "current_request": prompt}, ensure_ascii=False
        )
    if provider == "local":
        prompt = (
            system
            + "\n\nDữ liệu của yêu cầu (JSON):\n"
            + prompt
            + "\n\nChỉ trả về một đối tượng JSON theo cấu trúc trên."
        )
    async with httpx.AsyncClient(timeout=httpx.Timeout(90, connect=8), trust_env=False) as client:
        result = await generate(
            client, provider, execution_key(owner, provider), model, system, prompt
        )
    result.raise_for_status()
    parsed, _usage = decode(provider, result.json())
    if not isinstance(parsed, dict):
        raise ValueError("Dịch vụ AI trả dữ liệu sai cấu trúc.")
    return parsed, provider, model
