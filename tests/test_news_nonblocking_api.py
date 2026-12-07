from __future__ import annotations

import sqlite3
from typing import Any

from fastapi.testclient import TestClient

from risk_dashboard.api.main import app
from risk_dashboard.modules.news_intelligence.api import public as news_public
from risk_dashboard.modules.news_intelligence.application.services import NewsIntelligenceService


def test_persist_refresh_catches_savepoint_locking_protocol_error() -> None:
    class FailingSavepointConn:
        def execute(self, sql: str, *args: Any):
            if sql.startswith("RELEASE SAVEPOINT"):
                raise sqlite3.OperationalError("locking protocol")
            return None

    svc = NewsIntelligenceService()
    svc._refresh = lambda conn, prefetched=None: None  # type: ignore[method-assign]
    failed = svc._persist_refresh(
        FailingSavepointConn(),  # type: ignore[arg-type]
        savepoint="news_highlight_refresh",
        prefetched=([], {"source_count": 1, "successful_source_count": 1, "errors": []}),
        error_log="test locking protocol",
    )
    assert failed is True


def test_public_news_feed_and_highlights_use_nonblocking_cache_and_bg_refresh(monkeypatch) -> None:
    calls: dict[str, Any] = {"feed": [], "highlights": [], "bg": 0}

    class FakeNewsService:
        def get_feed(self, **kwargs: Any) -> dict[str, Any]:
            calls["feed"].append(kwargs.get("allow_refresh"))
            return {
                "freshness": "stale",
                "source_count": 5,
                "articles": [{"article_id": "a1", "headline": "Cached news"}],
            }

        def get_highlights(self, **kwargs: Any) -> dict[str, Any]:
            calls["highlights"].append(kwargs.get("allow_refresh"))
            return {
                "freshness": "stale",
                "source_count": 5,
                "items": [{"article_id": "a1", "headline": "Cached highlight"}],
            }

        def refresh_in_background(self) -> bool:
            calls["bg"] += 1
            return True

    monkeypatch.setattr(news_public, "NewsIntelligenceService", FakeNewsService)
    client = TestClient(app)

    r_feed = client.get("/api/v1/public/news/feed?limit=24&force=false")
    r_hl = client.get("/api/v1/public/news/highlights?period=day&limit=8&force=false")

    assert r_feed.status_code == 200
    assert r_hl.status_code == 200
    assert calls["feed"] == [False]
    assert calls["highlights"] == [False]
    assert calls["bg"] == 2
