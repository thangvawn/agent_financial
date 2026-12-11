"""Private Office bridge. Only the analysis API is exposed to Northstar accounts."""
import hashlib
import os
import re
import sys
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, ConfigDict, Field
from fastapi.responses import JSONResponse
from starlette.concurrency import run_in_threadpool
import httpx

from risk_dashboard.modules.auth.application.dependencies import resolve_principal
from risk_dashboard.modules.auth.schemas.principal import AuthPrincipal
from risk_dashboard.platform.database.config import project_root
from risk_dashboard.modules.learning.research.credentials import active_provider, LABELS
from risk_dashboard.modules.pro_lab.application import office_model_bridge as broker
from risk_dashboard.platform.ai_runtime.local_gateway import model_name
from risk_dashboard.modules.pro_lab.application.office_news import public_news_snapshot

router = APIRouter(prefix="/simulation/office", tags=["Trading Office"])
SOCKET = os.getenv("NORTHSTAR_OFFICE_SOCKET") or (
    str(project_root() / ".local-dev/trading-office/engine.sock")
    if sys.platform == "darwin" else "/run/northstar-office/engine.sock"
)


router.include_router(broker.router)
OfficeProvider = Literal["local","openai","gemini","anthropic","google","deepseek"]


class AnalysisRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    ticker: str = Field(pattern=r"^[A-Za-z0-9^][A-Za-z0-9.^=_-]{0,39}$")
    date: str = Field(pattern=r"^\d{4}-\d{2}-\d{2}$")
    provider: OfficeProvider
    quick_model: str = Field(min_length=1, max_length=150)
    deep_model: str = Field(min_length=1, max_length=150)
    analysts: list[Literal["market", "social", "news", "fundamentals"]] = Field(min_length=1, max_length=4)
    depth: int = Field(ge=1, le=5)
    language: str = Field(min_length=1, max_length=60)


def room_id(account_id: str) -> str:
    return hashlib.sha256(("northstar-office-v1:"+account_id).encode()).hexdigest()


_OFFICE_CLIENTS: dict[tuple[str, int], httpx.AsyncClient] = {}


def _get_office_client() -> httpx.AsyncClient:
    key = (SOCKET, id(httpx.AsyncHTTPTransport))
    client = _OFFICE_CLIENTS.get(key)
    if client is None or client.is_closed:
        transport = httpx.AsyncHTTPTransport(uds=SOCKET)
        client = httpx.AsyncClient(
            transport=transport,
            base_url="http://office",
            timeout=20,
            limits=httpx.Limits(max_connections=32, max_keepalive_connections=16),
        )
        _OFFICE_CLIENTS[key] = client
    return client


async def room_response(principal, path, *, method=None, payload=None, params=None, grant=None):
    try:
        client = _get_office_client()
        r = await client.request(
            method or ("POST" if payload is not None else "GET"),
            f"/rooms/{room_id(principal.account_id)}/{path}",
            headers={"X-Northstar-Office-Grant":grant} if grant else {},
            json=payload,
            params=params,
        )
        value = r.json()
    except (httpx.RequestError, ValueError) as exc:
        raise HTTPException(503, "Chưa kết nối được bộ chạy Trading Office.") from exc
    if r.status_code >= 500:
        raise HTTPException(503, "Trading Office tạm thời chưa xử lý được yêu cầu.")
    return value, r.status_code


async def call(principal, path, **options):
    value, status = await room_response(principal, path, **options)
    return JSONResponse(value, status_code=status, headers={"Cache-Control":"no-store"})


async def report_snapshot(principal, sid):
    value, status = await room_response(principal, session_path(sid))
    if status != 200:
        raise HTTPException(status, "Không đọc được phiên Office trong tài khoản này.")
    return value


def session_path(sid):
    if not re.fullmatch(r"[a-z0-9-]{1,80}", sid):
        raise HTTPException(404, "Không tìm thấy phiên.")
    return "sessions/"+sid


@router.get("/bootstrap")
async def bootstrap(p: AuthPrincipal=Depends(resolve_principal)):
    value, status = await room_response(p,"bootstrap")
    if status == 200:
        provider=active_provider(p.account_id)
        default=model_name(provider)
        value.update(providers=[provider], provider_labels={provider:LABELS.get(provider,"Gateway local")},
                     provider_configured={provider:True})
        value["defaults"]={**value.get("defaults",{}),"provider":provider,"quick_model":default,"deep_model":default}
    return JSONResponse(value,status_code=status,headers={"Cache-Control":"no-store"})


@router.get("/models")
async def models(provider: OfficeProvider|None=None,p: AuthPrincipal=Depends(resolve_principal)):
    selected=provider or active_provider(p.account_id)
    ids=await broker.models_for(p.account_id,selected)
    options=[{"id":m,"label":m} for m in ids]
    return {"provider":selected,"quick":options,"deep":options,"warning":""}


@router.get("/sessions")
async def sessions(p: AuthPrincipal=Depends(resolve_principal)):
    return await call(p,"sessions")


@router.post("/sessions")
async def start(payload: AnalysisRequest,p: AuthPrincipal=Depends(resolve_principal)):
    ids=await broker.models_for(p.account_id,payload.provider)
    chosen={payload.quick_model,payload.deep_model}
    if not chosen.issubset(ids):
        raise HTTPException(422,"Model không thuộc dịch vụ đang kích hoạt.")
    request = payload.model_dump()
    if {"social", "news"}.intersection(payload.analysts):
        snapshot = await run_in_threadpool(public_news_snapshot, payload.ticker, payload.date)
        if snapshot is not None:
            request["public_news"] = snapshot
    grant=broker.mint(p.account_id,payload.provider,chosen)
    try:
        response=await call(p,"sessions",payload=request,grant=grant)
    except BaseException:
        broker.revoke(grant)
        raise
    if response.status_code>=400:
        broker.revoke(grant)
    return response


@router.get("/sessions/{sid}")
async def detail(sid:str,p: AuthPrincipal=Depends(resolve_principal)):
    return await call(p,session_path(sid))


@router.delete("/sessions/{sid}")
async def delete_session(sid: str, p: AuthPrincipal = Depends(resolve_principal)):
    return await call(p, session_path(sid), method="DELETE")


@router.get("/sessions/{sid}/events")
async def events(sid:str,after:int=Query(0,ge=0),p: AuthPrincipal=Depends(resolve_principal)):
    return await call(p,session_path(sid)+"/events",params={"after":after})


@router.post("/sessions/{sid}/cancel")
async def cancel(sid:str,p: AuthPrincipal=Depends(resolve_principal)):
    return await call(p,session_path(sid)+"/cancel",payload={})
