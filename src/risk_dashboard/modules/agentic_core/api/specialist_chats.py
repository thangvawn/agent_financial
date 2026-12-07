"""Current account + specialist + optional historical replay boundary on every operation."""

import hashlib
import json
import re
from typing import Any, Literal
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, ConfigDict, Field, ValidationError, field_validator
from starlette.concurrency import run_in_threadpool

from risk_dashboard.modules.auth.application.dependencies import resolve_principal
from risk_dashboard.modules.auth.schemas.principal import AuthPrincipal
from risk_dashboard.modules.pro_lab.application import quanta_market

from ..application.quant_copilot_service import run_quant_copilot
from ..application.specialist_context import LearnContext, MarketContext
from ..application.specialist_reply import (
    BctcContext,
    NewsContext,
    domain_reply,
    stream_domain_reply,
)
from ..infrastructure.specialist_chats import ChatSpace, StaleChat
from .quant_copilot import QuantCopilotRequest

router = APIRouter(prefix="/chats")
Agent = Literal["bctc", "news", "quant", "market", "learn"]


def space(
    agent: Agent,
    scope: str = Query("", max_length=90),
    p: AuthPrincipal = Depends(resolve_principal),
):
    if p.is_anonymous or not p.account_id:
        raise HTTPException(401, "Cần đăng nhập để mở lịch sử.")
    if scope and (agent != "quant" or not scope.startswith("replay:")):
        raise HTTPException(422, "Phạm vi phát lại không hợp lệ.")
    return ChatSpace(p.account_id, agent, scope)


class NewChat(BaseModel):
    model_config = ConfigDict(extra="forbid")
    request_id: UUID


class NewTurn(NewChat):
    revision: int = Field(ge=0)
    prompt: str = Field(min_length=1, max_length=1000)
    context: dict[str, Any] = Field(default_factory=dict)

    @field_validator("prompt")
    @classmethod
    def nonempty(cls, value):
        if not value.strip():
            raise ValueError("Câu hỏi trống.")
        return value.strip()


def checked(fn, *args):
    try:
        return fn(*args)
    except LookupError as ex:
        raise HTTPException(404, str(ex)) from ex
    except StaleChat as ex:
        raise HTTPException(409, str(ex)) from ex


def _validate_turn_context(agent: str, cid: UUID, req: NewTurn):
    cls = {
        "quant": QuantCopilotRequest,
        "news": NewsContext,
        "bctc": BctcContext,
        "market": MarketContext,
        "learn": LearnContext,
    }[agent]
    if set(req.context) - set(cls.model_fields) or "prompt" in req.context:
        raise HTTPException(422, "Ngữ cảnh không thuộc trợ lý này.")
    try:
        args = {**req.context, "prompt": req.prompt} if agent == "quant" else req.context
        context = cls.model_validate(args)
        encoded = json.dumps(args, sort_keys=True, ensure_ascii=False, allow_nan=False)
    except (ValidationError, ValueError) as ex:
        raise HTTPException(422, "Ngữ cảnh hoặc dữ liệu không hợp lệ.") from ex
    if len(encoded) > 100000:
        raise HTTPException(422, "Ngữ cảnh quá dài.")
    fingerprint = hashlib.sha256((req.prompt + "\n" + encoded).encode()).hexdigest()
    ident = (str(cid), str(req.request_id), req.revision, fingerprint)
    return context, ident


async def _run_quant_turn(context, prompt: str, history: list[dict[str, str]]):
    reply = await run_quant_copilot(context.model_dump(), history=history)
    code = reply.get("suggested_dsl")
    if code:
        try:
            if not isinstance(code, str) or len(code) > 20000:
                raise ValueError("Mã chiến lược không hợp lệ.")
            for signal in ("rsi", "ema"):
                if re.search(rf"\b{signal}\b", prompt, re.I) and not re.search(
                    rf"\b{signal}\s*\(", code, re.I
                ):
                    raise ValueError("Sai chỉ báo.")
            await run_in_threadpool(quanta_market.calculate, {"mode": "validate", "code": code})
        except (ValueError, RuntimeError):
            reply = {k: reply[k] for k in ("source", "model") if k in reply}
            reply.update(
                mode="analysis",
                answer="Mã đề xuất chưa vượt qua kiểm tra cú pháp hoặc chỉ báo yêu cầu. "
                "Hãy nêu lại điều kiện vào và thoát lệnh.",
            )
    return reply, f"{context.ticker} · {context.interval}"


def _sse(event: str, payload: Any) -> str:
    return f"event: {event}\ndata: {json.dumps(payload, ensure_ascii=False)}\n\n"


@router.get("/{agent}")
def list_chats(
    q: str = Query("", max_length=200), offset: int = Query(0, ge=0), ws: ChatSpace = Depends(space)
):
    return ws.list(q, offset)


@router.post("/{agent}")
def create(req: NewChat, ws: ChatSpace = Depends(space)):
    return ws.create(str(req.request_id))


@router.get("/{agent}/{cid}")
def detail(cid: UUID, ws: ChatSpace = Depends(space)):
    return checked(ws.read, str(cid))


@router.post("/{agent}/{cid}/select")
def select(cid: UUID, ws: ChatSpace = Depends(space)):
    return checked(ws.read, str(cid), True)


@router.delete("/{agent}/{cid}", status_code=204)
def delete(cid: UUID, ws: ChatSpace = Depends(space)):
    checked(ws.delete, str(cid))


@router.post("/{agent}/{cid}/turns")
async def send(cid: UUID, req: NewTurn, ws: ChatSpace = Depends(space)):
    context, ident = _validate_turn_context(ws.agent, cid, req)
    existing, history = await run_in_threadpool(checked, ws.prepare, *ident)
    if existing:
        return existing
    if ws.agent == "quant":
        reply, subject = await _run_quant_turn(context, req.prompt, history)
    else:
        reply, subject = await domain_reply(ws.agent, req.prompt, context, history, owner=ws.owner)
    return await run_in_threadpool(checked, ws.append, *ident, req.prompt, reply, subject)


@router.post("/{agent}/{cid}/turns/stream")
async def send_stream(cid: UUID, req: NewTurn, ws: ChatSpace = Depends(space)):
    context, ident = _validate_turn_context(ws.agent, cid, req)
    existing, history = await run_in_threadpool(checked, ws.prepare, *ident)

    async def events():
        if existing:
            yield _sse("done", existing)
            return
        if ws.agent == "quant":
            reply, subject = await _run_quant_turn(context, req.prompt, history)
            saved = await run_in_threadpool(
                checked, ws.append, *ident, req.prompt, reply, subject
            )
            yield _sse("done", saved)
            return
        final_reply = None
        final_subject = ""
        async for ev in stream_domain_reply(
            ws.agent, req.prompt, context, history, owner=ws.owner
        ):
            if ev["type"] == "meta":
                yield _sse("meta", {"model": ev["model"], "subject": ev["subject"]})
            elif ev["type"] == "delta":
                yield _sse("delta", {"delta": ev["delta"]})
            elif ev["type"] == "interrupted":
                yield _sse("error", {"code": "stream_interrupted", "detail": ev["detail"]})
                return
            elif ev["type"] == "done":
                final_reply = ev["reply"]
                final_subject = ev["subject"]
        if final_reply is None:
            yield _sse("error", {"code": "stream_interrupted", "detail": "Phản hồi chưa hoàn tất. Hãy thử lại."})
            return
        saved = await run_in_threadpool(
            checked, ws.append, *ident, req.prompt, final_reply, final_subject
        )
        yield _sse("done", saved)

    return StreamingResponse(
        events(),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
    )
