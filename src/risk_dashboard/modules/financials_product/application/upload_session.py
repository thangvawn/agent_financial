from __future__ import annotations

import hashlib
import hmac
import json
import math
import os
import re
import secrets
import unicodedata
import uuid
from typing import Any

from fastapi import Cookie, Header, HTTPException

from risk_dashboard.modules.auth.application.dependencies import resolve_principal
from risk_dashboard.modules.auth.application.scope_resolver import BASE_SCOPES
from risk_dashboard.modules.auth.application.security import utc_now_iso
from risk_dashboard.modules.auth.infrastructure.sqlite import SqliteAccountRepository
from risk_dashboard.modules.auth.schemas.principal import AuthPrincipal, ConsentSnapshot
from risk_dashboard.platform.database import open_app_state_db

_EPHEMERAL_ANON_SECRET = secrets.token_bytes(32)
_BCTC_ANON_COOKIE = "bctc_anon_session"


def _anon_cookie_secret() -> bytes:
    configured = os.getenv("AUTH_COOKIE_SECRET") or os.getenv("API_SECRET_KEY")
    return configured.encode("utf-8") if configured else _EPHEMERAL_ANON_SECRET


def _sign_bctc_anon_id(anon_id: str) -> str:
    sig = hmac.new(_anon_cookie_secret(), anon_id.encode("utf-8"), hashlib.sha256).hexdigest()
    return f"{anon_id}.{sig}"


def _verify_bctc_anon_cookie(raw_cookie: str | None) -> str | None:
    if not raw_cookie or "." not in raw_cookie or len(raw_cookie) > 200:
        return None
    anon_id, _, provided_sig = raw_cookie.partition(".")
    if not re.fullmatch(r"anon_bctc_[0-9a-f]{16}", anon_id):
        return None
    expected_sig = hmac.new(_anon_cookie_secret(), anon_id.encode("utf-8"), hashlib.sha256).hexdigest()
    return anon_id if hmac.compare_digest(provided_sig, expected_sig) else None


def resolve_bctc_upload_principal(
    authorization: str | None = Header(default=None),
    bctc_anon_session: str | None = Cookie(default=None, alias=_BCTC_ANON_COOKIE),
) -> AuthPrincipal:
    """Resolve authenticated principal or signed anonymous BCTC upload identity."""
    if authorization is not None:
        return resolve_principal(authorization=authorization)
    anon_id = _verify_bctc_anon_cookie(bctc_anon_session) or f"anon_bctc_{uuid.uuid4().hex[:16]}"
    return AuthPrincipal(
        account_id=anon_id,
        session_id=f"anon_sess_{anon_id.removeprefix('anon_bctc_')}",
        assurance="anonymous",
        scopes=BASE_SCOPES,
        is_anonymous=True,
        consent=ConsentSnapshot(memory=False, analytics=False, policy_version="1.0.0"),
        resolved_at=utc_now_iso(),
    )


def _workbook_owner(principal: AuthPrincipal, session_id: str | None) -> str:
    """Resolve a bounded storage owner without trusting client account IDs."""
    owner = principal.account_id if not principal.is_anonymous else (session_id or principal.session_id)
    owner = str(owner or "").strip()
    if not owner or len(owner) > 160 or not re.fullmatch(r"[A-Za-z0-9][A-Za-z0-9._:-]{0,159}", owner):
        raise HTTPException(status_code=400, detail="Phiên BCTC không hợp lệ.")
    if principal.is_anonymous and (
        owner.lower().startswith(("acc_", "sess_"))
        or SqliteAccountRepository().get_by_id(account_id=owner) is not None
    ):
        raise HTTPException(status_code=401, detail="Thông tin xác thực không hợp lệ.")
    return owner


def _workbook_key(ticker: str, owner: str) -> str:
    normalized = ticker.upper().strip()
    if not re.fullmatch(r"[A-Z0-9][A-Z0-9._-]{0,19}", normalized):
        raise HTTPException(status_code=422, detail="Mã doanh nghiệp không hợp lệ.")
    return f"bctc_workbook_v1:{owner}:{normalized}"


def _read_saved_workbook(key: str) -> dict[str, Any] | None:
    with open_app_state_db() as conn:
        row = conn.execute("SELECT value FROM app_kv WHERE key = ?", (key,)).fetchone()
    if row is None:
        return None
    try:
        payload = json.loads(row["value"])
    except (TypeError, json.JSONDecodeError) as exc:
        raise HTTPException(status_code=500, detail="Dữ liệu workbook đã lưu không hợp lệ.") from exc
    return payload if isinstance(payload, dict) else None


def _normalize_upload_header(value: object) -> str:
    """Normalize Vietnamese/English CSV headers without changing their meaning."""
    text = unicodedata.normalize("NFKD", str(value or ""))
    text = "".join(ch for ch in text if not unicodedata.combining(ch))
    return " ".join(text.casefold().replace("_", " ").split())


def _parse_upload_number(raw: object, *, field: str, row_number: int) -> float | None:
    """Parse common financial number formats and keep blanks as missing."""
    if raw is None:
        return None
    text = str(raw).replace("\u00a0", " ").strip()
    if not text or text in {"-", "—", "–", "n/a", "na", "null"}:
        return None
    negative = text.startswith("(") and text.endswith(")")
    if negative:
        text = text[1:-1].strip()
    text = text.replace(" ", "").replace("₫", "").replace("đ", "").replace("Đ", "")
    text = text.replace("%", "").replace("−", "-")
    if text.casefold().startswith("q") and text[1:].isdigit():
        text = text[1:]
    if not text:
        return None
    if "," in text and "." in text:
        text = text.replace(".", "").replace(",", ".") if text.rfind(",") > text.rfind(".") else text.replace(",", "")
    elif "," in text:
        chunks = text.split(",")
        text = "".join(chunks) if len(chunks[-1]) == 3 and all(c.isdigit() for c in chunks) else text.replace(",", ".")
    elif "." in text:
        chunks = text.split(".")
        if len(chunks) > 1 and len(chunks[-1]) == 3 and len(chunks[0]) <= 3 and all(c.isdigit() for c in chunks):
            text = "".join(chunks)
    try:
        value = float(text)
    except (TypeError, ValueError) as exc:
        raise ValueError(f"Dòng {row_number}, trường '{field}': số không hợp lệ '{raw}'.") from exc
    if not math.isfinite(value):
        raise ValueError(f"Dòng {row_number}, trường '{field}': số phải hữu hạn.")
    return -value if negative else value
