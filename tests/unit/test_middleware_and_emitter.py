from __future__ import annotations

import time
from pathlib import Path

from fastapi import FastAPI, Response
from fastapi.testclient import TestClient

from risk_dashboard.api.middleware import APIKeyMiddleware, RequestLoggingMiddleware, _secrets_match
from risk_dashboard.modules.analytics_monitoring.application import emitter
from risk_dashboard.modules.analytics_monitoring.infrastructure.repositories.sqlite import (
    SqliteAnalyticsMonitoringRepository,
    reset_analytics_monitoring_state,
)
from risk_dashboard.platform.database import clear_db_path_cache, clear_migration_cache


def _build_test_app() -> FastAPI:
    app = FastAPI()
    app.add_middleware(RequestLoggingMiddleware)
    app.add_middleware(APIKeyMiddleware)

    @app.get("/health")
    def health():
        return {"status": "ok"}

    @app.get("/assets/app.js")
    def static_asset():
        return Response(content="console.log(1);", media_type="application/javascript")

    @app.get("/api/v1/public/ping")
    def public_ping():
        return {"pong": True}

    @app.post("/api/v1/public/action")
    def public_action():
        return {"ok": True}

    @app.get("/api/v1/public/fail")
    def public_fail():
        return Response(status_code=500, content="err")

    @app.get("/admin/trading-lab/status")
    def trading_lab_status():
        return {"lab": "ok"}

    @app.get("/protected/data")
    def protected_data():
        return {"secret": True}

    return app


def test_api_key_middleware_timing_safe_and_unicode_safe(monkeypatch):
    assert _secrets_match("secret-key-α", "secret-key-α")
    assert not _secrets_match("wrong-key-γ", "secret-key-α")
    assert not _secrets_match("", "")

    client = TestClient(_build_test_app())
    monkeypatch.setenv("API_SECRET_KEY", "secret-key-α")
    monkeypatch.setenv("ADMIN_TRADING_LAB_KEY", "lab-key-123")

    # Non-ASCII configured secret compared against ASCII header must return 401, not TypeError.
    assert client.get("/protected/data", headers={"X-API-Key": "wrong-key"}).status_code == 401

    monkeypatch.setenv("API_SECRET_KEY", "secret-key-123")
    assert client.get("/protected/data", headers={"X-API-Key": "secret-key-123"}).status_code == 200

    assert (
        client.get(
            "/admin/trading-lab/status",
            headers={"X-Admin-Trading-Lab-Key": "bad-lab"},
        ).status_code
        == 401
    )
    assert (
        client.get(
            "/admin/trading-lab/status",
            headers={"X-Admin-Trading-Lab-Key": "lab-key-123"},
        ).status_code
        == 200
    )


def test_request_logging_skips_static_samples_gets_and_buffers_nonblocking(
    tmp_path: Path, monkeypatch
):
    db_file = tmp_path / "telemetry.db"
    monkeypatch.setenv("RISK_DASHBOARD_DB_PATH", str(db_file))
    monkeypatch.setenv("API_SECRET_KEY", "")
    monkeypatch.setenv("ANALYTICS_OPS_GET_SAMPLE_EVERY", "5")
    clear_db_path_cache()
    clear_migration_cache()
    reset_analytics_monitoring_state()

    repo = SqliteAnalyticsMonitoringRepository()
    original_save = repo.save_events
    batches: list[int] = []

    def slow_save(self, events):
        time.sleep(0.15)
        batches.append(len(events))
        return original_save(events)

    monkeypatch.setattr(SqliteAnalyticsMonitoringRepository, "save_events", slow_save)
    client = TestClient(_build_test_app())

    start = time.perf_counter()
    assert client.get("/health").status_code == 200
    assert client.get("/assets/app.js").status_code == 200
    assert client.options("/api/v1/public/ping").status_code in (200, 405)
    for _ in range(5):
        assert client.get("/api/v1/public/ping").status_code == 200
    assert client.post("/api/v1/public/action").status_code == 200
    assert client.get("/api/v1/public/fail").status_code == 500
    elapsed = time.perf_counter() - start

    # 10 requests dispatched well under 0.15s despite slow SQLite persistence.
    assert elapsed < 0.12
    assert emitter.flush_analytics_events(timeout=2.0)

    saved = repo.list_events(event_category="ops", event_name="ops_api_request_logged")
    paths = [e.properties_json for e in saved]
    assert len(saved) == 3  # 1 sampled GET (out of 5) + 1 POST + 1 500 error
    assert not any("/health" in p or "/assets/app.js" in p for p in paths)
    assert any("/api/v1/public/action" in p for p in paths)
    assert any("/api/v1/public/fail" in p for p in paths)

    emitter.shutdown_analytics_emitter(timeout=1.0)


def test_sync_emit_product_and_ops_events_remain_immediate(tmp_path: Path, monkeypatch):
    db_file = tmp_path / "sync_emit.db"
    monkeypatch.setenv("RISK_DASHBOARD_DB_PATH", str(db_file))
    clear_db_path_cache()
    clear_migration_cache()
    reset_analytics_monitoring_state()

    emitter.emit_product_event(
        event_name="goal_created",
        module="goals",
        surface="goals",
        properties={"goal_type": "emergency_fund"},
    )
    emitter.emit_ops_event(
        event_name="ops_data_refresh_logged",
        module="insights",
        surface="insights",
        properties={"freshness_status": "fresh"},
    )
    events = SqliteAnalyticsMonitoringRepository().list_events()
    assert {e.event_name for e in events} == {"goal_created", "ops_data_refresh_logged"}
