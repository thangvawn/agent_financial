"""Private Office bridge. Only the analysis API is exposed to Northstar accounts."""
import hashlib
import os
import re
import sys
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, ConfigDict, Field
from fastapi.responses import JSONResponse
import httpx

from risk_dashboard.modules.auth.application.dependencies import resolve_principal
from risk_dashboard.modules.auth.schemas.principal import AuthPrincipal
from risk_dashboard.platform.database.config import project_root

router = APIRouter(prefix="/simulation/office", tags=["Trading Office"])
SOCKET = os.getenv("NORTHSTAR_OFFICE_SOCKET") or (
    str(project_root() / ".local-dev/trading-office/engine.sock")
    if sys.platform == "darwin" else "/run/northstar-office/engine.sock"
)


OfficeProvider = Literal["openai", "google", "anthropic", "deepseek"]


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


async def room_response(principal, path, *, method=None, payload=None, params=None):
    try:
        client = _get_office_client()
        r = await client.request(
            method or ("POST" if payload is not None else "GET"),
            f"/rooms/{room_id(principal.account_id)}/{path}",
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
    return await call(p,"bootstrap")


@router.get("/models")
async def models(provider: OfficeProvider="openai",p: AuthPrincipal=Depends(resolve_principal)):
    return await call(p,"models",params={"provider":provider})


@router.get("/sessions")
async def sessions(p: AuthPrincipal=Depends(resolve_principal)):
    return await call(p,"sessions")


@router.post("/sessions")
async def start(payload: AnalysisRequest,p: AuthPrincipal=Depends(resolve_principal)):
    return await call(p,"sessions",payload=payload.model_dump())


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
