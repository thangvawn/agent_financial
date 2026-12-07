from __future__ import annotations

from typing import Any

from risk_dashboard.modules.agentic_core.application import market_grounding
from risk_dashboard.modules.agentic_core.application.specialist_context import (
    MarketContext,
    build_market_evidence,
)


def test_build_market_evidence_includes_vn_indices_breadth_and_ticker(monkeypatch) -> None:
    class FakeGlobalProducer:
        def snapshot(self, *, read_only: bool = False) -> dict[str, Any]:
            assert read_only is True
            return {
                "as_of": "2026-12-05T08:00:00+00:00",
                "groups": {
                    "indices": [
                        {"symbol": "VNINDEX", "name": "VN-Index", "price": 1659.55, "change": 9.81, "change_pct": 0.6},
                        {"symbol": "SPX", "name": "S&P 500", "price": 6000.0, "change": 10.0, "change_pct": 0.17},
                    ]
                },
            }

    class FakeVnProducer:
        def snapshot(self, *, read_only: bool = False) -> dict[str, Any]:
            assert read_only is True
            return {
                "as_of": "2026-12-05T15:00:00+07:00",
                "last_success_at": "2026-12-05T15:00:00+07:00",
                "freshness": "fresh",
                "items": [
                    {"symbol": "FPT", "name": "FPT Corp", "exchange": "HOSE", "price": 46800, "change": 150, "change_pct": 0.32, "volume": 17678400, "market_cap": 150000},
                    {"symbol": "VNM", "name": "Vinamilk", "exchange": "HOSE", "price": 64000, "change": -800, "change_pct": -1.27, "volume": 3200000, "market_cap": 130000},
                ],
            }

    monkeypatch.setattr(market_grounding, "GlobalMarketFeedProducer", FakeGlobalProducer)
    monkeypatch.setattr(market_grounding, "VnMarketFeedProducer", FakeVnProducer)

    subject, evidence, _ = build_market_evidence(
        MarketContext(tab="tong_quan"),
        owner="",
        prompt="tóm tắt nhanh VN-Index và FPT hôm nay",
    )

    assert subject == "Thị trường & Danh mục"
    snap = evidence["market_snapshot"]
    assert [row["symbol"] for row in snap["vn_indices"]] == ["VNINDEX"]
    assert snap["vn_indices"][0]["price"] == 1659.55
    assert snap["market_breadth"] == {"total_items": 2, "advancers": 1, "unchanged": 0, "decliners": 1}
    assert [row["symbol"] for row in snap["mentioned_tickers"]] == ["FPT"]
    assert snap["mentioned_tickers"][0]["price"] == 46800
