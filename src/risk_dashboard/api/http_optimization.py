"""HTTP compression (SSE-safe), public security headers, and Cache-Control helpers."""
from __future__ import annotations

from pathlib import Path

from starlette.datastructures import MutableHeaders
from starlette.middleware.gzip import GZipMiddleware
from starlette.responses import Response
from starlette.staticfiles import StaticFiles
from starlette.types import ASGIApp, Message, Receive, Scope, Send

_SSE_PATH_SUFFIXES = ("/turns/stream", "/events", "/stream")

_SECURITY_HEADERS: tuple[tuple[str, str], ...] = (
    ("X-Content-Type-Options", "nosniff"),
    ("X-Frame-Options", "SAMEORIGIN"),
    ("Referrer-Policy", "strict-origin-when-cross-origin"),
    ("Permissions-Policy", "camera=(), microphone=(), geolocation=()"),
)

_PUBLIC_CACHE_RULES: tuple[tuple[str, str], ...] = (
    ("/financials/", "public, max-age=120, stale-while-revalidate=300"),
    ("/api/v1/public/news/feed", "public, max-age=60, stale-while-revalidate=120"),
    ("/api/v1/public/news/economic-calendar", "public, max-age=60, stale-while-revalidate=120"),
    ("/api/v1/public/learning/", "public, max-age=60, stale-while-revalidate=120"),
)


def _match_public_cache_control(method: str, path: str) -> str | None:
    if method != "GET":
        return None
    for prefix, value in _PUBLIC_CACHE_RULES:
        if path.startswith(prefix):
            return value
    return None


class PublicHardeningMiddleware:
    """Attach production security headers and safe edge Cache-Control on public GET routes."""

    def __init__(self, app: ASGIApp) -> None:
        self.app = app

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return

        method = str(scope.get("method", "GET")).upper()
        path = str(scope.get("path", ""))
        cache_rule = _match_public_cache_control(method, path)

        async def send_with_headers(message: Message) -> None:
            if message["type"] == "http.response.start":
                headers = MutableHeaders(scope=message)
                for key, val in _SECURITY_HEADERS:
                    headers.setdefault(key, val)
                if cache_rule and int(message.get("status", 0)) == 200:
                    headers.setdefault("Cache-Control", cache_rule)
            await send(message)

        await self.app(scope, receive, send_with_headers)


class SSESafeGZipMiddleware:
    """Apply GZip compression to responses >= minimum_size while bypassing SSE routes."""

    def __init__(self, app: ASGIApp, *, minimum_size: int = 1000, compresslevel: int = 5) -> None:
        self.app = app
        self._gzip = GZipMiddleware(app, minimum_size=minimum_size, compresslevel=compresslevel)

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return
        path = scope.get("path", "")
        # A reader may first probe a byte range and then fetch the full book.
        # Serve both from the same on-disk representation and ETag.
        if path.startswith("/learning-assets/books/") or path.endswith(_SSE_PATH_SUFFIXES):
            await self.app(scope, receive, send)
            return
        headers = dict(scope.get("headers") or [])
        accept = headers.get(b"accept", b"").decode("latin-1").lower()
        if "text/event-stream" in accept:
            await self.app(scope, receive, send)
            return
        await self._gzip(scope, receive, send)


class CachedStaticFiles(StaticFiles):
    """StaticFiles subclass that attaches explicit Cache-Control headers."""

    def __init__(self, *, directory: Path, cache_control: str, html: bool = False) -> None:
        super().__init__(directory=directory, html=html)
        self._cache_control = cache_control

    async def get_response(self, path: str, scope: Scope) -> Response:
        response = await super().get_response(path, scope)
        if response.status_code == 200 and "cache-control" not in response.headers:
            response.headers["Cache-Control"] = self._cache_control
        return response
