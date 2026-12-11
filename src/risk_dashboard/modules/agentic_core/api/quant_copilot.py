"""FastAPI endpoint for Simulation Lab's interactive Quant AI Copilot."""
from __future__ import annotations

from typing import Any

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field, FiniteFloat

from risk_dashboard.modules.agentic_core.application.quant_copilot_service import run_quant_copilot
from risk_dashboard.modules.auth.application.dependencies import resolve_principal
from risk_dashboard.modules.auth.schemas.principal import AuthPrincipal

router = APIRouter()


class EmaPrefix(BaseModel):
    close_count: int = Field(gt=0, le=1000000)
    seeds: dict[int, FiniteFloat] = Field(min_length=1, max_length=6)


class QuantCopilotRequest(BaseModel):
    prompt: str = Field(..., min_length=1, max_length=1000)
    ticker: str = Field(default="FPT", max_length=24)
    interval: str = Field(default="1d", max_length=12)
    action_type: str = Field(default="analyze", max_length=32)
    bars: list[dict[str, Any]] = Field(default_factory=list, max_length=260)
    ema_prefix: EmaPrefix | None = None
    position: dict[str, Any] | None = None
    cash_balance: float | None = None
    metrics: dict[str, Any] | None = None
    current_code: str | None = Field(default=None, max_length=20000)


@router.post("/quant-copilot")
async def quant_copilot_endpoint(
    payload: QuantCopilotRequest,
    principal: AuthPrincipal = Depends(resolve_principal),
) -> dict[str, Any]:
    if not principal.account_id or principal.is_anonymous:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Authentication required.")
    return await run_quant_copilot(payload.model_dump())
