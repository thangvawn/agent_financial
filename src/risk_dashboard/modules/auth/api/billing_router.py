"""Subscription status and VietQR upgrade checkout endpoints."""

from __future__ import annotations

import os
from typing import Any, Literal

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field

from risk_dashboard.modules.auth.application.dependencies import resolve_principal
from risk_dashboard.modules.auth.application.subscription_service import (
    confirm_vietqr_payment,
    create_vietqr_checkout,
    get_subscription,
)
from risk_dashboard.modules.auth.schemas.principal import AuthPrincipal

router = APIRouter(tags=["Billing & Subscription"])


class VietQrCheckoutRequest(BaseModel):
    plan_id: Literal["pro_monthly", "pro_semester"] = "pro_monthly"


class VietQrConfirmRequest(BaseModel):
    order_code: str = Field(min_length=4, max_length=64)


@router.get("/subscription")
def read_subscription(principal: AuthPrincipal = Depends(resolve_principal)) -> dict[str, Any]:
    """Return active subscription tier and quota limits for the signed-in account."""
    return get_subscription(principal.account_id)


@router.post("/vietqr-checkout")
def start_vietqr_checkout(
    req: VietQrCheckoutRequest,
    principal: AuthPrincipal = Depends(resolve_principal),
) -> dict[str, Any]:
    """Create a VietQR checkout order for Pro monthly or semester access."""
    try:
        return create_vietqr_checkout(account_id=principal.account_id, plan_id=req.plan_id)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@router.post("/vietqr-confirm")
def confirm_vietqr_order(
    req: VietQrConfirmRequest,
    principal: AuthPrincipal = Depends(resolve_principal),
) -> dict[str, Any]:
    """Confirm a VietQR transfer (sandbox self-confirm disabled in production unless opted in)."""
    allow_sandbox = os.getenv("ALLOW_SANDBOX_BILLING", "0").strip().lower() in {"1", "true", "yes"}
    if not allow_sandbox:
        raise HTTPException(
            status_code=403,
            detail="Xác nhận VietQR thủ công bị khóa trên môi trường public. Vui lòng thanh toán qua webhook ngân hàng hoặc liên hệ quản trị viên.",
        )
    try:
        return confirm_vietqr_payment(account_id=principal.account_id, order_code=req.order_code)
    except LookupError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except PermissionError as exc:
        raise HTTPException(status_code=403, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
