from __future__ import annotations

from datetime import datetime, timezone
from typing import Any

from risk_dashboard.modules.data_hub.application import services as data_hub_services
from risk_dashboard.modules.news_intelligence.application.enrichment import enrich_article
from risk_dashboard.modules.news_intelligence.application.services import NewsIntelligenceService
from risk_dashboard.modules.news_intelligence.domain.entities import NewsArticle
from risk_dashboard.platform.database import open_app_state_db


def test_global_terminal_reads_news_non_blocking_and_schedules_refresh(monkeypatch) -> None:
    calls: dict[str, Any] = {"get_feed": [], "bg": 0}

    class FakeFeedProducer:
        def snapshot(self, *, read_only: bool = False) -> dict[str, Any]:
            assert read_only is True
            return {
                "as_of": "2026-12-05T14:00:00+00:00",
                "freshness": "fresh",
                "groups": {
                    "indices": [{"symbol": "SPX", "price": 6000.0, "change_pct": 0.5}],
                    "fx": [],
                    "commodities": [],
                    "crypto": [],
                },
                "group_meta": {},
            }

        def refresh_in_background(self) -> bool:
            return True

    class FakeNewsService:
        def get_feed(self, *, limit: int = 50, allow_refresh: bool = True) -> dict[str, Any]:
            calls["get_feed"].append((limit, allow_refresh))
            return {
                "freshness": "stale",
                "confidence_label": "limited",
                "stale_reason": "news_feed_cache_stale_or_unavailable",
                "as_of": "2026-12-05T13:00:00+00:00",
                "articles": [{"article_id": "a1", "title": "Cached headline"}],
                "clusters": [],
                "pulse": {},
            }

        def refresh_in_background(self) -> bool:
            calls["bg"] += 1
            return True

    monkeypatch.setattr(data_hub_services, "GlobalMarketFeedProducer", FakeFeedProducer)
    monkeypatch.setattr(data_hub_services, "NewsIntelligenceService", FakeNewsService)

    payload = data_hub_services.DataHubService().get_global_terminal(view="dashboard")

    assert payload["terminal"]["status"] == "ready"
    assert calls["get_feed"] == [(40, False)]
    assert calls["bg"] == 1
    assert payload["widgets"]["market_news"] == [{"article_id": "a1", "title": "Cached headline"}]


def test_news_get_feed_fetches_outside_sqlite_transaction() -> None:
    now = datetime.now(timezone.utc)

    class ConcurrentCheckProducer:
        sources = ()

        def fetch(self) -> tuple[list[NewsArticle], dict[str, Any]]:
            # Verify no SQLite write lock/savepoint is held during external fetch.
            with open_app_state_db() as conn:
                conn.execute("BEGIN IMMEDIATE")
                assert conn.execute("SELECT 1").fetchone()[0] == 1
            article = enrich_article(
                NewsArticle(
                    article_id="probe_1",
                    headline="Markets steady",
                    summary="Summary",
                    source="Reuters",
                    source_id="reuters",
                    source_tier=1,
                    source_flag="official",
                    region="US",
                    category="macro",
                    url="https://example.com/probe_1",
                    published_at=now.isoformat(),
                    fetched_at=now.isoformat(),
                    sort_ts=int(now.timestamp()),
                )
            )
            return [article], {"source_count": 1, "successful_source_count": 1, "errors": []}

    feed = NewsIntelligenceService(producer=ConcurrentCheckProducer()).get_feed(force=True)
    assert feed["freshness"] == "fresh"
    assert len(feed["articles"]) == 1
