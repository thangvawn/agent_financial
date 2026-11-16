from __future__ import annotations

import sys
import types
from unittest.mock import patch

import pytest

from risk_dashboard.modules.data_hub.application.global_market_feed import GlobalMarketFeedProducer
from risk_dashboard.modules.data_hub.application.vn_market_feed import VnMarketFeedProducer
from risk_dashboard.modules.market_portfolio.application import derivatives_feed
from risk_dashboard.modules.news_intelligence.application import social_worker
from risk_dashboard.modules.news_intelligence.infrastructure import social_public_search


def test_global_market_feed_blocks_non_commercial_fetches(tmp_path, monkeypatch):
    monkeypatch.setenv("COMMERCIAL_DATA_ONLY", "1")
    producer = GlobalMarketFeedProducer(cache_dir=tmp_path)
    with (
        patch(
            "risk_dashboard.modules.data_hub.application.global_market_feed.download_yahoo",
            side_effect=AssertionError("download_yahoo must not be called"),
        ),
        patch.object(
            producer,
            "_fetch_crypto_snapshot_items",
            side_effect=AssertionError("crypto feed must not be called"),
        ),
        patch(
            "risk_dashboard.modules.data_hub.application.global_market_feed._fetch_vnstock_dataframe",
            side_effect=AssertionError("vnstock must not be called"),
        ),
    ):
        snap = producer.snapshot(force_refresh=True)
        hist = producer.history(symbol="VNINDEX", period="1mo", interval="1d", force_refresh=True)

    assert snap["stale_reason"] == "non_commercial_feed_disabled"
    assert snap["freshness"] == "degraded"
    assert hist["points"] == []


def test_vn_market_feed_blocks_ssi_vci_vnstock_when_commercial_mode(tmp_path, monkeypatch):
    monkeypatch.setenv("COMMERCIAL_DATA_ONLY", "1")
    producer = VnMarketFeedProducer(cache_dir=tmp_path)
    with patch(
        "risk_dashboard.modules.data_hub.application.vn_market_feed._fetch_ssi_price_board",
        side_effect=AssertionError("SSI scraper must not be called"),
    ):
        uni = producer.universe(force_refresh=True)
        snap = producer.snapshot(force_refresh=True)

    assert uni["tickers"] == []
    assert uni["source"] == "disabled_commercial_mode"
    assert snap["items"] == []
    assert snap["source"] == "disabled_commercial_mode"


def test_derivatives_feed_blocks_outbound_requests_when_commercial_mode(tmp_path, monkeypatch):
    monkeypatch.setenv("COMMERCIAL_DATA_ONLY", "1")
    monkeypatch.setattr(derivatives_feed, "_CACHE_PATH", tmp_path / "missing.json")
    derivatives_feed._MEM_CACHE.clear()
    with patch(
        "risk_dashboard.modules.market_portfolio.application.derivatives_feed.requests.get",
        side_effect=AssertionError("requests.get must not be called"),
    ):
        payload = derivatives_feed.fetch_derivatives_snapshot(vn30_price=1300.0)

    assert payload["source"] == "disabled_commercial_mode"
    assert payload["freshness"] == "unavailable"
    assert payload["stale"] is True


def test_social_worker_defaults_disabled_and_public_search_blocked(monkeypatch):
    monkeypatch.delenv("PYTEST_CURRENT_TEST", raising=False)
    monkeypatch.delenv("ENABLE_SOCIAL_WORKER", raising=False)
    with patch.object(
        social_worker.AgentReachAdapter,
        "available",
        side_effect=AssertionError("social worker should default disabled"),
    ):
        social_worker.start_social_worker()

    monkeypatch.setenv("COMMERCIAL_DATA_ONLY", "1")
    fake_reach = types.ModuleType("agent_reach")
    fake_channels = types.ModuleType("agent_reach.channels")
    fake_web = types.ModuleType("agent_reach.channels.web")
    fake_web._exa_call = lambda *args, **kwargs: (_ for _ in ()).throw(AssertionError("Exa MCP must not run"))
    fake_runtime = types.ModuleType("agent_reach.runtime")
    fake_result = types.ModuleType("agent_reach.runtime.result")

    class FakeReachError(Exception):
        def __init__(self, code: str, message: str):
            super().__init__(message)
            self.code = code

    fake_result.ReachError = FakeReachError
    with patch.dict(
        sys.modules,
        {
            "agent_reach": fake_reach,
            "agent_reach.channels": fake_channels,
            "agent_reach.channels.web": fake_web,
            "agent_reach.runtime": fake_runtime,
            "agent_reach.runtime.result": fake_result,
        },
    ):
        with pytest.raises(FakeReachError) as exc:
            social_public_search.search_public_posts("x", "VNM", 5, 3.0)
    assert exc.value.code == "DISABLED"

