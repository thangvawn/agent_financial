from unittest import mock

from fastapi.testclient import TestClient

from risk_dashboard.api.main import app, set_panel_for_testing


def test_health():
    c = TestClient(app)
    r = c.get("/health")
    assert r.status_code == 200
    body = r.json()
    assert body["status"] in ("ok", "degraded")
    assert "checks" in body
    assert "panel_loaded" in body["checks"]
    assert "model_available" in body["checks"]
    assert "ready" in body
    assert "panel" in body


def test_readiness_returns_503_when_runtime_is_not_ready():
    c = TestClient(app)
    r = c.get("/ready")
    assert r.status_code in (200, 503)
    body = r.json()
    assert body["ready"] is (r.status_code == 200)
    assert body["status"] in ("ready", "not_ready")


def test_panel_admin_requires_dedicated_key(monkeypatch):
    monkeypatch.delenv("ADMIN_SYSTEM_KEY", raising=False)
    monkeypatch.delenv("API_SECRET_KEY", raising=False)
    c = TestClient(app)
    payload = {"records": [{"date": "2024-01-01", "vn_index": 1000, "volume": 1}]}
    assert c.post("/admin/load-panel", json=payload).status_code == 503

    monkeypatch.setenv("ADMIN_SYSTEM_KEY", "panel-secret")
    assert (
        c.post(
            "/admin/load-panel", json=payload, headers={"X-Admin-System-Key": "wrong"}
        ).status_code
        == 401
    )
    loaded = c.post(
        "/admin/load-panel", json=payload, headers={"X-Admin-System-Key": "panel-secret"}
    )
    assert loaded.status_code == 200
    assert loaded.json() == {"ok": True, "rows": 1, "source_kind": "admin_upload"}


def test_panel_admin_rejects_invalid_schema(monkeypatch):
    monkeypatch.setenv("ADMIN_SYSTEM_KEY", "panel-secret")
    c = TestClient(app)
    response = c.post(
        "/admin/load-panel",
        headers={"X-Admin-System-Key": "panel-secret"},
        json={"records": [{"date": "not-a-date", "vn_index": 1000}]},
    )
    assert response.status_code == 422


def test_eod_requires_panel(synthetic_panel):
    set_panel_for_testing(synthetic_panel)
    c = TestClient(app)
    as_of = synthetic_panel["date"].iloc[-1].date()
    r = c.post("/eod/run", json={"as_of": str(as_of)})
    assert r.status_code == 200
    body = r.json()
    assert body["review"]["ok"] is True
    assert 0 <= body["quant"]["decision_score"] <= 1
    assert "metrics_by_horizon" in body["quant"]["backtest"]
    assert "provenance" in body["quant"]


def test_dashboard_page_and_state(synthetic_panel):
    set_panel_for_testing(synthetic_panel)
    c = TestClient(app)
    page = c.get("/dashboard")
    assert page.status_code == 200
    assert '<div id="root"></div>' in page.text
    assert "/assets/" in page.text

    state = c.get("/dashboard/state")
    assert state.status_code == 200
    payload = state.json()
    assert payload["loaded"] is True
    assert payload["rows"] == len(synthetic_panel)


def test_frontend_spa_routes_return_index():
    c = TestClient(app)

    for path in ("/assignments", "/simulation-lab"):
        page = c.get(path)
        assert page.status_code == 200
        assert '<div id="root"></div>' in page.text


def test_favicon_is_served():
    c = TestClient(app)

    favicon = c.get("/favicon.ico")
    assert favicon.status_code == 200
    assert favicon.headers["content-type"].startswith("image/")


def test_removed_reports_and_classroom_routes_return_not_found():
    c = TestClient(app)
    assert c.get("/reports").status_code == 404
    assert c.get("/classroom").status_code == 404


def test_removed_ai_tutor_route_returns_not_found():
    c = TestClient(app)
    assert c.get("/ai-tutor").status_code == 404


@mock.patch("risk_dashboard.api.main.cross_asset_prices_mod.build_cross_asset_dashboard")
def test_dashboard_cross_asset_returns_payload(mock_cross_asset):
    mock_cross_asset.return_value = {
        "as_of": "2026-04-16",
        "assets": [
            {
                "id": "gold",
                "label": "Vàng",
                "symbol": "GC=F",
                "market": "commodity",
                "status": "ok",
                "price": 3200.5,
                "change_1d_pct": 0.8,
                "change_1w_pct": 2.3,
                "change_1m_pct": 4.9,
                "bars": [{"time": 1713220800, "value": 3200.5}],
            }
        ],
    }
    c = TestClient(app)
    r = c.get("/dashboard/cross-asset?limit=180")
    assert r.status_code == 200
    body = r.json()
    assert body["as_of"] == "2026-04-16"
    assert body["assets"][0]["symbol"] == "GC=F"
    assert body["assets"][0]["bars"]
    mock_cross_asset.assert_called_once_with(limit=180)


def test_trading_lab_strategy_design_removed(monkeypatch):
    monkeypatch.delenv("ADMIN_TRADING_LAB_KEY", raising=False)
    monkeypatch.delenv("API_SECRET_KEY", raising=False)
    c = TestClient(app)
    payload = {
        "brief": "Thiết kế chiến lược tăng trưởng có stop-loss.",
        "roles": ["analyst", "risk_manager", "stop_loss"],
        "tickers": ["FPT", "VCB"],
        "start_date": "2024-01-01",
        "end_date": "2024-12-31",
        "initial_capital": 100000000,
        "risk_budget_pct": 8,
        "holding_period": "1-3 tháng",
    }
    unconfigured = c.post(
        "/admin/trading-lab/strategy-design",
        headers={"X-Admin-Trading-Lab-Key": "secret"},
        json=payload,
    )
    assert unconfigured.status_code == 401

    monkeypatch.setenv("ADMIN_TRADING_LAB_KEY", "secret")
    r = c.post(
        "/admin/trading-lab/strategy-design",
        headers={"X-Admin-Trading-Lab-Key": "secret"},
        json=payload,
    )
    assert r.status_code == 404


def test_research_model_report_endpoint():
    c = TestClient(app)
    r = c.get("/research/model-report")
    assert r.status_code == 200
    payload = r.json()
    assert "summary" in payload
    assert "model_version" in payload["summary"]


def test_chat_endpoint_removed(synthetic_panel):
    set_panel_for_testing(synthetic_panel)
    c = TestClient(app)
    as_of = synthetic_panel["date"].iloc[-1].date()
    r = c.post("/chat", json={"as_of": str(as_of), "message": "giải thích rủi ro hiện tại"})
    assert r.status_code == 404


def test_backtest_run_rejects_invalid_range():
    c = TestClient(app)
    r = c.post(
        "/backtest/run",
        json={
            "tickers": ["FPT"],
            "start_date": "2024-06-01",
            "end_date": "2024-01-01",
            "initial_capital": 1_000_000,
        },
    )
    assert r.status_code == 410
    assert "retire" in r.json()["detail"].lower()


@mock.patch("risk_dashboard.api.main.watchlist_prices_mod.sync_watchlist_ticker")
def test_watchlist_prices_get_returns_bars(mock_sync):
    import pandas as pd

    mock_sync.return_value = pd.DataFrame(
        {
            "open": [10.0],
            "high": [11.0],
            "low": [9.5],
            "close": [10.5],
            "volume": [1e6],
        },
        index=pd.DatetimeIndex([pd.Timestamp("2024-01-02")]),
    )
    c = TestClient(app)
    r = c.get("/watchlist/prices/FPT")
    assert r.status_code == 200
    body = r.json()
    assert body["ticker"] == "FPT"
    assert len(body["bars"]) == 1
    assert "open" in body["bars"][0]


def test_backtest_run_is_retired_in_public_surface():
    c = TestClient(app)
    r = c.post(
        "/backtest/run",
        json={
            "tickers": ["FPT"],
            "start_date": "2023-01-01",
            "end_date": "2024-01-01",
            "initial_capital": 1_000_000,
            "equal_weight": True,
            "include_benchmark": False,
        },
    )
    assert r.status_code == 410
    assert "pro" in r.json()["detail"].lower()
