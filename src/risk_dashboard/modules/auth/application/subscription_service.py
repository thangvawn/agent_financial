"""Account subscription tier storage and VietQR sandbox checkout service."""

from __future__ import annotations

import json
from calendar import monthrange
from datetime import datetime, timezone
from typing import Any
from urllib.parse import quote
from uuid import uuid4

from risk_dashboard.modules.auth.application.security import utc_now, utc_now_iso
from risk_dashboard.platform.database import open_app_state_db

_PLANS: dict[str, dict[str, Any]] = {
    "pro_monthly": {
        "plan_id": "pro_monthly",
        "plan_label": "Pro Tháng",
        "amount_vnd": 149000,
        "months": 1,
    },
    "pro_semester": {
        "plan_id": "pro_semester",
        "plan_label": "Pro Học kỳ (4 tháng)",
        "amount_vnd": 399000,
        "months": 4,
    },
}

_FREE_LIMITS = {
    "tier": "free",
    "plan_id": "free",
    "plan_label": "Miễn phí",
    "daily_ai_quota": 5,
    "bctc_cases_limit": 2,
    "a4_export_enabled": True,
}

_PRO_LIMITS = {
    "tier": "pro",
    "daily_ai_quota": 150,
    "bctc_cases_limit": 30,
    "a4_export_enabled": True,
}


def _sub_key(account_id: str) -> str:
    return f"billing:sub:{account_id}"


def _order_key(order_code: str) -> str:
    return f"billing:order:{order_code}"


def _build_qr_svg_data_url(order_code: str, amount_vnd: int) -> str:
    cells: list[str] = []
    seed = sum(ord(ch) * (idx + 1) for idx, ch in enumerate(f"{order_code}:{amount_vnd}"))
    for row in range(9):
        for col in range(9):
            is_finder = (row < 3 and col < 3) or (row < 3 and col >= 6) or (row >= 6 and col < 3)
            is_bit = ((seed + row * 17 + col * 31) % 3) == 0
            if is_finder or is_bit:
                x = 12 + col * 12
                y = 12 + row * 12
                cells.append(f'<rect x="{x}" y="{y}" width="10" height="10" rx="1.5" fill="#0f172a"/>')
    svg = (
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 132 132">'
        '<rect width="132" height="132" rx="8" fill="#ffffff"/>'
        f"{''.join(cells)}"
        '<text x="66" y="127" text-anchor="middle" font-size="8" font-family="sans-serif" fill="#0f766e">'
        f"VietQR · {amount_vnd:,}đ</text></svg>"
    )
    return f"data:image/svg+xml;utf8,{quote(svg)}"


def _ensure_kv_table(conn: Any) -> None:
    conn.execute("CREATE TABLE IF NOT EXISTS app_kv (key TEXT PRIMARY KEY, value TEXT NOT NULL)")


def _read_kv(conn: Any, key: str) -> dict[str, Any] | None:
    _ensure_kv_table(conn)
    row = conn.execute("SELECT value FROM app_kv WHERE key = ?", (key,)).fetchone()
    if row is None:
        return None
    try:
        data = json.loads(row["value"])
        return data if isinstance(data, dict) else None
    except Exception:
        return None


def _write_kv(conn: Any, key: str, payload: dict[str, Any]) -> None:
    _ensure_kv_table(conn)
    conn.execute(
        """
        INSERT INTO app_kv (key, value) VALUES (?, ?)
        ON CONFLICT(key) DO UPDATE SET value = excluded.value
        """,
        (key, json.dumps(payload, ensure_ascii=False)),
    )


def _add_plan_term(start: datetime, plan_id: str) -> datetime:
    year, month = divmod(start.year * 12 + start.month - 1 + _PLANS[plan_id]["months"], 12)
    return start.replace(year=year, month=month + 1, day=min(start.day, monthrange(year, month + 1)[1]))


def _read_time(value: str) -> datetime:
    timestamp = datetime.fromisoformat(value.replace("Z", "+00:00"))
    return timestamp.astimezone(timezone.utc) if timestamp.tzinfo else timestamp.replace(tzinfo=timezone.utc)


def _active_until(saved: dict[str, Any] | None) -> datetime | None:
    if not saved or saved.get("tier") != "pro":
        return None
    try:
        if saved.get("expires_at") is not None:
            return _read_time(saved["expires_at"])
        return _add_plan_term(_read_time(saved["activated_at"]), saved.get("plan_id") or "pro_monthly")
    except (KeyError, AttributeError, TypeError, ValueError, OverflowError):
        return None


def _subscription_view(account_id: str, saved: dict[str, Any] | None) -> dict[str, Any]:
    expires = _active_until(saved)
    if saved and expires and utc_now() < expires:
        return {
            "account_id": account_id,
            **_PRO_LIMITS,
            "plan_id": str(saved.get("plan_id") or "pro_monthly"),
            "plan_label": str(saved.get("plan_label") or "Pro Tháng"),
            "activated_at": saved.get("activated_at"),
            "expires_at": expires.isoformat(),
            "order_code": saved.get("order_code"),
        }
    return {
        "account_id": account_id,
        **_FREE_LIMITS,
        "activated_at": None,
        "expires_at": None,
        "order_code": None,
    }


def get_subscription(account_id: str) -> dict[str, Any]:
    """Resolve the tier at read time, including pre-expiry-schema subscriptions."""
    with open_app_state_db() as conn:
        return _subscription_view(account_id, _read_kv(conn, _sub_key(account_id)))


def get_account_tier(account_id: str) -> str:
    """Resolve scope tier string for auth principal ('pro' or 'community')."""
    sub = get_subscription(account_id)
    return "pro" if sub.get("tier") == "pro" else "community"


def create_vietqr_checkout(account_id: str, plan_id: str) -> dict[str, Any]:
    """Create a pending VietQR checkout order for Pro upgrade."""
    plan = _PLANS.get(plan_id)
    if plan is None:
        raise ValueError("Gói nâng cấp không hợp lệ.")
    order_code = f"NSPRO{uuid4().hex[:8].upper()}"
    amount_vnd = int(plan["amount_vnd"])
    order = {
        "order_code": order_code,
        "account_id": account_id,
        "plan_id": plan["plan_id"],
        "plan_label": plan["plan_label"],
        "amount_vnd": amount_vnd,
        "bank_name": "VietQR · Techcombank (Sandbox)",
        "account_number": "19036888999",
        "account_holder": "NORTHSTAR FINANCE LAB",
        "transfer_content": order_code,
        "qr_svg_data_url": _build_qr_svg_data_url(order_code, amount_vnd),
        "status": "pending",
        "created_at": utc_now_iso(),
    }
    with open_app_state_db() as conn:
        _write_kv(conn, _order_key(order_code), order)
    return order


def confirm_vietqr_payment(account_id: str, order_code: str) -> dict[str, Any]:
    """Confirm a pending VietQR order and activate Pro tier immediately."""
    clean_code = order_code.strip().upper()
    with open_app_state_db() as conn:
        conn.execute("BEGIN IMMEDIATE")
        order = _read_kv(conn, _order_key(clean_code))
        if order is None:
            raise LookupError("Không tìm thấy đơn thanh toán VietQR.")
        if order.get("account_id") != account_id:
            raise PermissionError("Bạn không có quyền xác nhận đơn thanh toán này.")
        saved = _read_kv(conn, _sub_key(account_id))
        if order["status"] == "paid":
            return {"ok": True, "order_code": clean_code, "subscription": _subscription_view(account_id, saved)}
        paid_at = utc_now_iso()
        paid_time = _read_time(paid_at)
        start = max(paid_time, _active_until(saved) or paid_time)
        order["status"] = "paid"
        order["paid_at"] = paid_at
        _write_kv(conn, _order_key(clean_code), order)

        sub_record = {
            "account_id": account_id,
            **_PRO_LIMITS,
            "plan_id": order["plan_id"],
            "plan_label": order["plan_label"],
            "activated_at": paid_at,
            "expires_at": _add_plan_term(start, order["plan_id"]).isoformat(),
            "order_code": clean_code,
        }
        _write_kv(conn, _sub_key(account_id), sub_record)
    return {"ok": True, "order_code": clean_code, "subscription": sub_record}
