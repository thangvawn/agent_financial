"""Shared thread-safe sliding-window rate limiting helpers and ASGI middleware."""
from __future__ import annotations

import os
import threading
import time

from fastapi import HTTPException, Request, Response
from starlette.middleware.base import BaseHTTPMiddleware, RequestResponseEndpoint
from starlette.responses import JSONResponse


class SlidingWindowRateLimiter:
    """Thread-safe in-process sliding-window rate limiter keyed by client or account ID."""

    def __init__(
        self,
        *,
        max_requests: int = 10,
        window_seconds: float = 60.0,
        max_keys: int = 4096,
    ) -> None:
        self.max_requests = max_requests
        self.window_seconds = window_seconds
        self.max_keys = max_keys
        self.buckets: dict[str, list[float]] = {}
        self._lock = threading.Lock()
        self._calls = 0

    def _evict_expired(self, now: float, window: float) -> None:
        expired = [k for k, ts in self.buckets.items() if not ts or (now - ts[-1]) >= window]
        for k in expired:
            del self.buckets[k]
        if len(self.buckets) > self.max_keys:
            overflow = len(self.buckets) - self.max_keys
            oldest = sorted(self.buckets.items(), key=lambda item: item[1][-1])[:overflow]
            for k, _ in oldest:
                self.buckets.pop(k, None)

    def allow(
        self,
        key: str,
        *,
        max_requests: int | None = None,
        window_seconds: float | None = None,
    ) -> tuple[bool, int]:
        limit = self.max_requests if max_requests is None else max_requests
        window = self.window_seconds if window_seconds is None else window_seconds
        if limit <= 0:
            return True, 0
        now = time.monotonic()
        with self._lock:
            self._calls += 1
            if self._calls % 256 == 0 or len(self.buckets) > self.max_keys:
                self._evict_expired(now, window)
            valid = [t for t in self.buckets.get(key, []) if now - t < window]
            if len(valid) >= limit:
                self.buckets[key] = valid
                retry_after = max(1, int(window - (now - valid[0])) + 1)
                return False, retry_after
            valid.append(now)
            self.buckets[key] = valid
        return True, 0

    def enforce(
        self,
        key: str,
        *,
        detail: str = "Rate limit exceeded. Maximum 10 runs per minute.",
    ) -> None:
        allowed, retry_after = self.allow(key)
        if not allowed:
            raise HTTPException(
                status_code=429,
                detail=detail,
                headers={"Retry-After": str(retry_after)},
            )


_AUTH_LIMITER = SlidingWindowRateLimiter(max_requests=60, window_seconds=60.0)
_AI_LIMITER = SlidingWindowRateLimiter(max_requests=60, window_seconds=60.0)


def _env_int(name: str, default: int) -> int:
    raw = os.getenv(name, "").strip()
    if not raw:
        return default
    try:
        return max(1, int(raw))
    except ValueError:
        return default


def _trusted_proxy_ips() -> set[str]:
    raw = os.getenv("TRUSTED_PROXY_IPS", "")
    return {ip.strip() for ip in raw.split(",") if ip.strip()}


def _client_key(request: Request) -> str:
    host = request.client.host if request.client else "unknown"
    trusted = _trusted_proxy_ips()
    if host not in trusted:
        return host
    cf_ip = request.headers.get("CF-Connecting-IP", "").strip()
    if cf_ip:
        return cf_ip
    raw_xff = request.headers.get("X-Forwarded-For", "")
    hops = [ip.strip() for ip in raw_xff.split(",") if ip.strip()]
    for ip in reversed(hops):
        if ip not in trusted:
            return ip
    return hops[0] if hops else host


class RateLimitMiddleware(BaseHTTPMiddleware):
    """Apply sliding-window limits to auth write endpoints and AI/upload/reader endpoints."""

    async def dispatch(self, request: Request, call_next: RequestResponseEndpoint) -> Response:
        path = request.url.path
        method = request.method.upper()
        if method == "OPTIONS":
            return await call_next(request)

        bucket_key: str | None = None
        limiter: SlidingWindowRateLimiter | None = None
        limit = 60
        auth_paths = ("/api/auth/", "/api/v1/public/auth/")
        is_auth_post = method == "POST" and (
            path.startswith(auth_paths) or path.endswith("/pro-lab/access-token")
        )
        is_ai_or_compute_post = method == "POST" and (
            "/tutor" in path
            or "/ai/" in path
            or "/agentic/" in path
            or "/ai-tutor" in path
            or "/learning/research/papers/" in path
            or "/video-agent/" in path
            or path.endswith("/pro-lab/runs")
            or path.endswith("/simulation/office/sessions")
            or path.endswith("/library/uploads")
            or path.endswith("/financials/upload")
            or path.endswith("/financials/import")
            or path.startswith("/api/v1/public/learning/tutor")
        )
        is_reader_get = method == "GET" and (
            "/learning/reader/check" in path or "/learning/reader/stream" in path
        )
        is_research_key_write = method in {"PUT", "DELETE"} and path.startswith(
            "/api/v1/public/learning/research/keys/"
        )
        if is_auth_post:
            limiter = _AUTH_LIMITER
            limit = _env_int("AUTH_RATE_LIMIT_MAX_REQUESTS", 15)
            bucket_key = f"auth:{_client_key(request)}"
        elif is_ai_or_compute_post or is_reader_get or is_research_key_write:
            limiter = _AI_LIMITER
            limit = _env_int("AI_RATE_LIMIT_MAX_REQUESTS", 60)
            bucket_key = f"ai:{_client_key(request)}"

        if limiter is not None and bucket_key is not None:
            allowed, retry_after = limiter.allow(bucket_key, max_requests=limit)
            if not allowed:
                return JSONResponse(
                    status_code=429,
                    content={"detail": "Rate limit exceeded. Please retry later."},
                    headers={"Retry-After": str(retry_after)},
                )
        return await call_next(request)
