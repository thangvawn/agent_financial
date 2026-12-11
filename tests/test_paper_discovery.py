"""Tests for on-demand OpenAlex/arXiv paper discovery and Learn Hub integration."""
from __future__ import annotations

import json

import pytest
from fastapi.testclient import TestClient

from risk_dashboard.modules.agentic_core.application.learn_grounding import build_learn_evidence
from risk_dashboard.modules.agentic_core.application.specialist_context import LearnContext
from risk_dashboard.modules.learning.application import paper_discovery
from risk_dashboard.modules.learning.application.paper_discovery import (
    _normalize_query,
    discover_and_store_papers,
)
from risk_dashboard.platform.database import (
    clear_db_path_cache,
    clear_migration_cache,
    open_app_state_db,
)


@pytest.fixture(autouse=True)
def _isolated_db(tmp_path, monkeypatch):
    db_path = str(tmp_path / "paper_discovery.db")
    monkeypatch.setenv("RISK_DASHBOARD_DB_PATH", db_path)
    monkeypatch.setenv("RISK_DASHBOARD_APP_STATE_DB", db_path)
    monkeypatch.setenv("RISK_DASHBOARD_SQLITE", db_path)
    clear_db_path_cache()
    clear_migration_cache()
    paper_discovery._CACHE.clear()
    yield
    clear_db_path_cache()
    clear_migration_cache()


def test_normalize_query_maps_vietnamese_finance_terms() -> None:
    en_dcf, topics_dcf = _normalize_query("cách định giá DCF doanh nghiệp")
    assert "valuation" in en_dcf.lower() and "dcf" in en_dcf.lower()
    assert "valuation" in topics_dcf

    en_beh, topics_beh = _normalize_query("tài chính hành vi sinh viên")
    assert "behavioral finance" in en_beh
    assert "behavioral_finance" in topics_beh


def test_openalex_discovery_upserts_and_deduplicates_papers() -> None:
    sample_json = json.dumps({
        "results": [
            {
                "id": "https://openalex.org/W1001",
                "title": "Behavioral Biases in Emerging Equity Markets",
                "publication_date": "2025-04-12",
                "cited_by_count": 42,
                "authorships": [{"author": {"display_name": "Nguyen Van A"}}],
                "best_oa_location": {"pdf_url": "https://example.org/w1001.pdf"},
                "primary_location": {"landing_page_url": "https://example.org/w1001"},
                "abstract_inverted_index": {"Retail": [0], "investors": [1], "trade": [2]},
            },
            {
                "id": "https://openalex.org/W1002",
                "title": "Herding Dynamics in Vietnam Stock Exchange",
                "publication_date": "2024-11-03",
                "cited_by_count": 19,
                "authorships": [{"author": {"display_name": "Tran Thi B"}}],
                "open_access": {"oa_url": "https://example.org/w1002.pdf"},
                "doi": "https://doi.org/10.1234/vn",
                "abstract_inverted_index": {"Market": [0], "stress": [1]},
            },
        ]
    })
    res1 = discover_and_store_papers(
        "tài chính hành vi", limit=4, fetcher=lambda _u, _t: sample_json
    )
    assert res1["inserted"] == 2 and res1["updated"] == 0
    assert len(res1["items"]) == 2
    assert res1["items"][0]["abstract"] == "Retail investors trade"
    assert res1["items"][0]["source"] == "openalex"

    res2 = discover_and_store_papers(
        "tài chính hành vi", limit=4, fetcher=lambda _u, _t: sample_json
    )
    assert res2["inserted"] == 0 and res2["updated"] == 2
    with open_app_state_db() as conn:
        count = conn.execute("SELECT COUNT(*) FROM learning_papers").fetchone()[0]
    assert count == 2


def test_arxiv_fallback_triggers_when_openalex_fails() -> None:
    arxiv_xml = """<?xml version="1.0" encoding="UTF-8"?>
    <feed xmlns="http://www.w3.org/2005/Atom">
      <entry>
        <id>http://arxiv.org/abs/2501.00001v1</id>
        <title>Option Pricing with Stochastic Volatility</title>
        <summary>Closed form approximations for European calls.</summary>
        <published>2025-01-02T00:00:00Z</published>
        <author><name>Jane Quant</name></author>
        <link rel="alternate" href="https://arxiv.org/abs/2501.00001"/>
        <link title="pdf" href="https://arxiv.org/pdf/2501.00001"/>
      </entry>
    </feed>"""

    def fake_fetch(url: str, _timeout: int) -> str:
        if "openalex.org" in url:
            raise RuntimeError("openalex timeout")
        return arxiv_xml

    res = discover_and_store_papers("options pricing", limit=3, fetcher=fake_fetch)
    assert res["inserted"] == 1
    assert res["items"][0]["source"] == "arxiv"
    # The Atom id is pinned to v1 even though the feed gives a latest-version PDF link.
    assert res["items"][0]["translation_source"] == "2501.00001v1"
    assert res["items"][0]["pdf_url"] == "https://arxiv.org/pdf/2501.00001v1"


def test_learn_grounding_auto_discovers_when_local_papers_empty(monkeypatch) -> None:
    def fake_discover(query: str, **_kwargs):
        return {
            "query": query,
            "inserted": 1,
            "updated": 0,
            "items": [{
                "paper_id": "paper_fresh_1",
                "title": "Yield Curve Forecasting in Emerging Asia",
                "abstract": "Nelson-Siegel term structure models.",
                "url": "https://example.org/yield-curve",
            }],
        }

    monkeypatch.setattr(paper_discovery, "discover_and_store_papers", fake_discover)
    _, ev, cits = build_learn_evidence(
        LearnContext(),
        owner="student1",
        prompt="tìm paper nghiên cứu về đường cong lợi suất trái phiếu",
    )
    assert any(p["paper_id"] == "paper_fresh_1" for p in ev["matched_papers"])
    assert "Yield Curve Forecasting in Emerging Asia" in ev["newly_added_papers"]
    assert ev["total_papers"] >= 1
    assert any(c["url"] == "https://example.org/yield-curve" for c in cits)


def test_public_discover_endpoint_delegates_to_service(monkeypatch) -> None:
    from risk_dashboard.api.main import app

    monkeypatch.setattr(
        paper_discovery,
        "discover_and_store_papers",
        lambda q, limit=5: {"query": q, "inserted": 1, "updated": 0, "items": [{"title": "X"}]},
    )
    client = TestClient(app)
    resp = client.post(
        "/api/v1/public/learning/catalog/papers/discover",
        json={"query": "fintech blockchain", "limit": 3},
    )
    assert resp.status_code == 200
    body = resp.json()
    assert body["inserted"] == 1 and body["items"][0]["title"] == "X"
