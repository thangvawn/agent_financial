from __future__ import annotations

import os
import time
from pathlib import Path

import pandas as pd
import pytest
from fastapi import HTTPException
from fastapi.testclient import TestClient

from risk_dashboard.api.main import app
from risk_dashboard.modules.agentic_core.application import graph as agentic_graph
from risk_dashboard.modules.auth.application.services import RegisterAccount
from risk_dashboard.modules.auth.infrastructure.sqlite import (
    SqliteAccountRepository,
    SqliteAccountSessionRepository,
)
from risk_dashboard.modules.data_hub.application import global_market_feed
from risk_dashboard.modules.market_portfolio.api import public as mp_public
from risk_dashboard.modules.market_portfolio.application import derivatives_feed
from risk_dashboard.modules.news_intelligence.application import social_service
from risk_dashboard.platform.ai_runtime.providers import google_gemini
from risk_dashboard.platform.database.config import clear_db_path_cache, project_root


def test_market_cache_paths_resolve_under_repo_root() -> None:
    expected_root = project_root()
    assert derivatives_feed._CACHE_PATH == (
        expected_root / "data" / "vn_market" / "derivatives_snapshot.json"
    )
    assert mp_public.VN_MARKET_CACHE_DIR == expected_root / "data" / "vn_market"
    assert "src" not in derivatives_feed._CACHE_PATH.relative_to(expected_root).parts


def test_derivatives_feed_reports_realtime_when_discovery_and_1m_bars_succeed(
    monkeypatch: pytest.MonkeyPatch,
    tmp_path: Path,
) -> None:
    monkeypatch.setattr(derivatives_feed, "_CACHE_PATH", tmp_path / "derivatives.json")
    derivatives_feed._MEM_CACHE.clear()

    class _Resp:
        def __init__(self, data):
            self._data = data

        def raise_for_status(self) -> None:
            return None

        def json(self):
            return self._data

    def fake_get(url: str, params=None, timeout=3, headers=None):
        if url == derivatives_feed._CONTRACTS_URL:
            return _Resp([{"type": "VN30F1M", "symbol": "VN30F2611", "marketPrice": 1350.0}])
        assert url == derivatives_feed._INTRADAY_URL
        return _Resp([{"t": int(derivatives_feed.time.time()), "o": 1348, "h": 1352, "l": 1347, "c": 1351, "v": 500}])

    monkeypatch.setattr(derivatives_feed.requests, "get", fake_get)
    payload = derivatives_feed.fetch_derivatives_snapshot(vn30_price=1345.0)
    assert payload["source"] == "dnse_1m"
    assert payload["freshness"] == "realtime"


def test_market_portfolio_symbol_validation_and_ttl_cache(
    monkeypatch: pytest.MonkeyPatch,
    tmp_path: Path,
) -> None:
    monkeypatch.setattr(mp_public, "VN_MARKET_CACHE_DIR", tmp_path / "vn_market")
    for bad in ("../secret", "FPT..VNM", "FPT/../../etc", "bad symbol!", ""):
        with pytest.raises(HTTPException) as exc:
            mp_public._validate_ticker_symbol(bad)
        assert exc.value.status_code == 400

    assert mp_public._validate_ticker_symbol(" fpt ") == "FPT"
    cache_path = mp_public._ticker_cache_path("profiles", "FPT")
    mp_public._write_ticker_cache(cache_path, {"symbol": "FPT", "name": "FPT Corp"})
    assert mp_public._read_ticker_cache(cache_path) == {"symbol": "FPT", "name": "FPT Corp"}

    expired_ts = time.time() - (mp_public._TICKER_CACHE_TTL_SECONDS + 60)
    os.utime(cache_path, (expired_ts, expired_ts))
    assert mp_public._read_ticker_cache(cache_path) is None


def test_bctc_anonymous_upload_isolated_across_clients_and_blocks_acc_spoof(
    monkeypatch: pytest.MonkeyPatch,
    tmp_path: Path,
) -> None:
    db_path = str(tmp_path / "bctc_sec.db")
    monkeypatch.setenv("RISK_DASHBOARD_DB_PATH", db_path)
    monkeypatch.setenv("RISK_DASHBOARD_APP_STATE_DB", db_path)
    monkeypatch.setenv("RISK_DASHBOARD_FINANCIAL_UPLOADS_DIR", str(tmp_path / "uploads"))
    monkeypatch.setenv("RISK_DASHBOARD_FINANCIALS_DIR", str(tmp_path / "financials"))
    clear_db_path_cache()

    try:
        account, _ = RegisterAccount(
            accounts=SqliteAccountRepository(),
            sessions=SqliteAccountSessionRepository(),
        ).execute(name="Registered", email="reg-bctc@example.test", password="strong-password-123")

        csv_bytes = b"metric,2023,2024\nRevenue,100,120\nNet_Income,10,15\n"

        client1 = TestClient(app)
        up = client1.post(
            "/financials/upload",
            data={"ticker": "FPT"},
            files={"file": ("bctc.csv", csv_bytes, "text/csv")},
        )
        assert up.status_code == 200
        upload_id = up.json()["upload_id"]
        assert "bctc_anon_session" in client1.cookies

        # Same anonymous client can analyze its own upload
        own = client1.post(f"/financials/uploads/{upload_id}/analyze")
        assert own.status_code == 200

        # Different anonymous client or forged cookie cannot access client1's upload
        client2 = TestClient(app)
        assert client2.post(f"/financials/uploads/{upload_id}/analyze").status_code == 404
        client2.cookies.set("bctc_anon_session", "anon_bctc_0000000000000000.deadbeef")
        assert client2.post(f"/financials/uploads/{upload_id}/analyze").status_code == 404

        # Spoofing registered account_id via X-Session-ID on workbook model returns 401
        spoof = client2.get("/financials/FPT/model", headers={"X-Session-ID": account.account_id})
        assert spoof.status_code == 401
    finally:
        clear_db_path_cache()


def test_global_market_feed_pandas_compat_and_unified_yahoo_cache(
    monkeypatch: pytest.MonkeyPatch,
    tmp_path: Path,
) -> None:
    idx = pd.date_range("2024-01-01", periods=3, freq="D")
    df = pd.DataFrame({"close": [10.0, 11.0, 12.0]}, index=idx)
    calls: list[str] = []
    orig_resample = df.resample

    def fake_resample(rule: str, *args, **kwargs):
        calls.append(rule)
        if rule == "ME":
            raise ValueError("Invalid frequency: ME")
        return orig_resample(rule, *args, **kwargs)

    monkeypatch.setattr(df, "resample", fake_resample)
    out = global_market_feed._resample_compat(df, "ME").last()
    assert calls == ["ME", "M"]
    assert float(out["close"].iloc[-1]) == 12.0

    # Yahoo intraday period normalization shares one cache key between max and 7d for 1m
    global_market_feed._MEM_HISTORY_CACHE.clear()
    producer = global_market_feed.GlobalMarketFeedProducer(cache_dir=tmp_path)
    fetch_calls: list[tuple[str, str]] = []

    def fake_fetch(*, instrument, period: str, interval: str):
        fetch_calls.append((period, interval))
        return {
            "as_of": global_market_feed._utc_now_iso(),
            "source": "yahoo_finance",
            "points": [{"date": "2026-01-01T00:00:00Z", "price": 100.0}],
        }

    monkeypatch.setattr(producer, "_fetch_yahoo_history", fake_fetch)
    res_max = producer.history(symbol="SPX", period="max", interval="1m")
    res_7d = producer.history(symbol="SPX", period="7d", interval="1m")
    assert len(fetch_calls) == 1
    assert res_max["points"] == res_7d["points"]
    assert (tmp_path / "history" / "v3_SPX_7d_1m.json").exists()
    assert not (tmp_path / "history" / "v3_SPX_max_1m.json").exists()


def test_social_topic_detail_returns_none_when_post_missing_from_topics(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setattr(social_service, "get_post", lambda owner, post_id: {"id": post_id})
    monkeypatch.setattr(social_service, "list_posts", lambda owner, hours=168: [])
    monkeypatch.setattr(social_service, "build_topics", lambda posts: [])
    assert social_service.topic_detail("acc_1", "post_missing") is None


def test_gemini_default_model_unified() -> None:
    assert google_gemini.DEFAULT_GEMINI_MODEL == "gemini-3.5-flash"
    assert agentic_graph.DEFAULT_GEMINI_MODEL is google_gemini.DEFAULT_GEMINI_MODEL
