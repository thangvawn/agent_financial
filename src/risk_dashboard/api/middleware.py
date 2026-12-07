from __future__ import annotations

import hmac
import itertools
import logging
import os
import threading
import time

from fastapi import Request, Response
from starlette.middleware.base import BaseHTTPMiddleware, RequestResponseEndpoint
from starlette.responses import JSONResponse

from risk_dashboard.modules.analytics_monitoring.application.emitter import enqueue_ops_event
from risk_dashboard.platform.security.access_control import get_token_scopes, scope_allows

logger = logging.getLogger(__name__)

PUBLIC_PATHS = {"/health", "/ready", "/docs", "/redoc", "/openapi.json"}
PUBLIC_PATH_PREFIXES = ("/api/v1/public/auth/", "/api/me/", "/api/v1/public/")
SKIP_ANALYTICS_PATHS = PUBLIC_PATHS | {"/favicon.ico"}
SKIP_ANALYTICS_PREFIXES = (
    "/admin/analytics",
    "/api/v1/public/analytics/",
    "/learning-assets",
    "/assets/",
)
_SLOW_GET_MS = 500.0
_DEFAULT_GET_SAMPLE_EVERY = 10
_get_sample_counter = itertools.count()
_get_sample_lock = threading.Lock()


def _secrets_match(provided: str, expected: str) -> bool:
    return bool(expected) and hmac.compare_digest(
        provided.encode("utf-8"),
        expected.encode("utf-8"),
    )


def _get_sample_every() -> int:
    raw = os.getenv("ANALYTICS_OPS_GET_SAMPLE_EVERY", "").strip()
    if not raw:
        return _DEFAULT_GET_SAMPLE_EVERY
    try:
        return max(0, int(raw))
    except ValueError:
        return _DEFAULT_GET_SAMPLE_EVERY


def _should_record_ops_event(method: str, status_code: int, duration_ms: float) -> bool:
    upper = method.upper()
    if upper in {"OPTIONS", "HEAD"}:
        return False
    if status_code >= 400 or duration_ms >= _SLOW_GET_MS or upper != "GET":
        return True
    sample_every = _get_sample_every()
    if sample_every <= 0:
        return False
    if sample_every == 1:
        return True
    with _get_sample_lock:
        idx = next(_get_sample_counter)
    return (idx % sample_every) == 0


def _pro_lab_local_test_open() -> bool:
    explicit = os.getenv("PRO_LAB_LOCAL_TEST_OPEN", "").strip().lower()
    if explicit in {"1", "true", "yes", "on"}:
        logger.warning(
            "PRO_LAB_LOCAL_TEST_OPEN is enabled — /api/v1/pro/pro-lab/* is unauthenticated. "
            "Never set this in production."
        )
        return True
    return False


def _has_admin_or_pro_access(request: Request, path: str, secret: str) -> tuple[bool | None, str]:
    """Fail-closed gate for /admin/trading-lab, /admin/pro-lab, and /api/v1/pro/*."""
    api_key_ok = bool(secret) and _secrets_match(request.headers.get("X-API-Key", ""), secret)
    raw_token = request.headers.get("X-Access-Token", "").strip()
    token = get_token_scopes(raw_token) if raw_token else None
    lab = os.getenv("ADMIN_TRADING_LAB_KEY", "").strip()
    provided_lab = request.headers.get("X-Admin-Trading-Lab-Key", "").strip()
    if path.startswith("/admin/trading-lab"):
        if api_key_ok or (token and scope_allows(token.scopes, "admin:pro_lab:manage")) or _secrets_match(provided_lab, lab):
            return True, ""
        return False, "Invalid or missing admin credentials"
    if path == "/api/v1/pro/pro-lab/ai/health":
        return True, ""
    if path.startswith("/api/v1/pro/pro-lab") or path.startswith("/api/v1/pro/simulation-lab"):
        if api_key_ok or _pro_lab_local_test_open() or (token and scope_allows(token.scopes, "pro:pro_lab:use")):
            return True, ""
        return False, "Pro Lab access token required"
    if path.startswith("/admin/pro-lab"):
        if api_key_ok or (token and scope_allows(token.scopes, "admin:pro_lab:manage")) or (
            path == "/admin/pro-lab/access/bootstrap" and _secrets_match(provided_lab, lab)
        ):
            return True, ""
        return False, "Invalid or missing admin credentials"
    return None, ""


_KNOWN_ADMIN_PREFIXES = (
    "/admin/cms", "/admin/trust-safety", "/admin/analytics",
    "/admin/load-panel", "/admin/learning-cms",
)


class APIKeyMiddleware(BaseHTTPMiddleware):
    """Fail-closed gate for admin/pro routes and optional global API key gate."""

    async def dispatch(self, request: Request, call_next: RequestResponseEndpoint) -> Response:
        path = request.url.path
        if path in PUBLIC_PATHS or any(path.startswith(p) for p in PUBLIC_PATH_PREFIXES):
            return await call_next(request)

        secret = os.getenv("API_SECRET_KEY", "")
        authorized, detail = _has_admin_or_pro_access(request, path, secret)
        if authorized is True:
            return await call_next(request)
        if authorized is False:
            return JSONResponse(status_code=401, content={"detail": detail})

        if not secret:
            if path.startswith("/admin/") and not path.startswith(_KNOWN_ADMIN_PREFIXES):
                return JSONResponse(status_code=401, content={"detail": "Invalid or missing admin credentials"})
            return await call_next(request)

        if not _secrets_match(request.headers.get("X-API-Key", ""), secret):
            return JSONResponse(status_code=401, content={"detail": "Invalid or missing API key"})
        return await call_next(request)


class RequestLoggingMiddleware(BaseHTTPMiddleware):
    """Log every request with method, path, status, and duration."""

    async def dispatch(self, request: Request, call_next: RequestResponseEndpoint) -> Response:
        start = time.perf_counter()
        response = await call_next(request)
        duration_ms = (time.perf_counter() - start) * 1000
        path = request.url.path
        logger.info(
            "%s %s → %d (%.0fms)",
            request.method,
            path,
            response.status_code,
            duration_ms,
        )
        if _should_skip_analytics_logging(path):
            return response
        if not _should_record_ops_event(request.method, response.status_code, duration_ms):
            return response
        enqueue_ops_event(
            event_name="ops_api_request_logged",
            module="api",
            surface=_surface_for_path(path),
            properties={
                "method": request.method,
                "path": path,
                "status_code": response.status_code,
                "success": response.status_code < 500,
                "latency_ms": round(duration_ms, 2),
                "endpoint_group": _endpoint_group_for_path(path),
            },
        )
        return response


def _should_skip_analytics_logging(path: str) -> bool:
    return path in SKIP_ANALYTICS_PATHS or path.startswith(SKIP_ANALYTICS_PREFIXES)


def _endpoint_group_for_path(path: str) -> str:
    if path.startswith("/admin/"):
        return "admin"
    if path.startswith("/api/v1/pro/"):
        return "pro"
    if path.startswith("/api/v1/public/"):
        return "public"
    return "system"


def _surface_for_path(path: str) -> str:
    if path.startswith("/admin/analytics"):
        return "analytics_monitoring"
    if path.startswith("/admin/trust-safety"):
        return "trust_safety"
    if path.startswith("/admin/pro-lab"):
        return "pro_lab_admin"
    if path.startswith("/api/v1/pro/pro-lab"):
        return "pro_lab"
    if path.startswith("/api/v1/public/"):
        trimmed = path.removeprefix("/api/v1/public/").split("/", 1)[0]
        return trimmed or "public_api"
    if path.startswith("/admin/"):
        return path.removeprefix("/admin/").split("/", 1)[0] or "admin_api"
    return "system"
