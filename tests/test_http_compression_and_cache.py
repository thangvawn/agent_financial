"""Tests for SSE-safe GZip compression and static asset Cache-Control headers."""
from __future__ import annotations

from pathlib import Path

from fastapi import FastAPI
from fastapi.responses import JSONResponse, StreamingResponse
from fastapi.testclient import TestClient

from risk_dashboard.api.http_optimization import (
    CachedStaticFiles,
    PublicHardeningMiddleware,
    SSESafeGZipMiddleware,
)


def _build_test_app(tmp_path: Path) -> FastAPI:
    app = FastAPI()
    app.add_middleware(PublicHardeningMiddleware)
    app.add_middleware(SSESafeGZipMiddleware, minimum_size=200)

    @app.get("/api/big-json")
    def big_json() -> JSONResponse:
        return JSONResponse({"items": [{"id": i, "label": f"ticker-{i}"} for i in range(60)]})

    @app.get("/financials/FPT/analysis")
    def fpt_analysis() -> JSONResponse:
        return JSONResponse({"ticker": "FPT", "latest_period": "2026-Q3"})

    @app.get("/api/v1/public/news/feed")
    def news_feed() -> JSONResponse:
        return JSONResponse({"items": [{"title": "Market update"}]})

    @app.get("/api/me/rights")
    def private_rights() -> JSONResponse:
        return JSONResponse({"plan": "pro"})

    @app.post("/api/v1/public/agentic/chats/market/123/turns/stream")
    def sse_stream() -> StreamingResponse:
        def _gen():
            yield "event: meta\ndata: {\"model\":\"test\"}\n\n"
            yield "event: delta\ndata: " + ("x" * 600) + "\n\n"
            yield "event: done\ndata: {\"ok\":true}\n\n"

        return StreamingResponse(_gen(), media_type="text/event-stream")

    assets_dir = tmp_path / "assets"
    assets_dir.mkdir()
    (assets_dir / "bundle-abc123.js").write_text("console.log('ok');\n" * 40, encoding="utf-8")
    app.mount(
        "/assets",
        CachedStaticFiles(directory=assets_dir, cache_control="public, max-age=31536000, immutable"),
        name="assets",
    )
    return app


def test_gzip_compresses_large_json_responses(tmp_path: Path) -> None:
    client = TestClient(_build_test_app(tmp_path))
    resp = client.get("/api/big-json", headers={"Accept-Encoding": "gzip"})
    assert resp.status_code == 200
    assert resp.headers.get("content-encoding") == "gzip"
    assert len(resp.json()["items"]) == 60


def test_gzip_bypasses_sse_streaming_routes(tmp_path: Path) -> None:
    client = TestClient(_build_test_app(tmp_path))
    resp = client.post(
        "/api/v1/public/agentic/chats/market/123/turns/stream",
        headers={"Accept-Encoding": "gzip"},
    )
    assert resp.status_code == 200
    assert resp.headers.get("content-encoding") is None
    assert "event: done" in resp.text


def test_cached_static_files_sets_immutable_cache_control(tmp_path: Path) -> None:
    client = TestClient(_build_test_app(tmp_path))
    resp = client.get("/assets/bundle-abc123.js", headers={"Accept-Encoding": "gzip"})
    assert resp.status_code == 200
    assert resp.headers.get("cache-control") == "public, max-age=31536000, immutable"
    assert resp.headers.get("content-encoding") == "gzip"


def test_public_hardening_sets_security_headers_and_edge_cache(tmp_path: Path) -> None:
    client = TestClient(_build_test_app(tmp_path))
    fpt = client.get("/financials/FPT/analysis")
    assert fpt.status_code == 200
    assert fpt.headers.get("x-content-type-options") == "nosniff"
    assert fpt.headers.get("x-frame-options") == "SAMEORIGIN"
    assert fpt.headers.get("referrer-policy") == "strict-origin-when-cross-origin"
    assert "camera=()" in (fpt.headers.get("permissions-policy") or "")
    assert fpt.headers.get("cache-control") == "public, max-age=120, stale-while-revalidate=300"

    news = client.get("/api/v1/public/news/feed")
    assert news.status_code == 200
    assert news.headers.get("cache-control") == "public, max-age=60, stale-while-revalidate=120"


def test_public_hardening_never_caches_private_endpoints(tmp_path: Path) -> None:
    client = TestClient(_build_test_app(tmp_path))
    resp = client.get("/api/me/rights")
    assert resp.status_code == 200
    assert resp.headers.get("cache-control") is None
    assert resp.headers.get("x-content-type-options") == "nosniff"
