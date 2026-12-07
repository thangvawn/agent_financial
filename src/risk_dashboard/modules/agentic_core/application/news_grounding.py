"""Live latest-news grounding and query-aware retrieval for the News specialist."""
from __future__ import annotations

import os
import re
from typing import Any

from risk_dashboard.modules.news_intelligence.application.clustering import cluster_articles
from risk_dashboard.modules.news_intelligence.application.services import (
    NewsIntelligenceService,
    _article_payload,
    _build_today_brief,
    _freshness,
)
from risk_dashboard.modules.news_intelligence.domain.social_topics import instruments
from risk_dashboard.platform.database import open_app_state_db

_TOPIC_KEYWORDS = (
    "lãi suất", "tỷ giá", "vàng", "dầu", "fed", "lạm phát",
    "ngân hàng", "bất động sản", "chứng khoán", "vn-index", "vnindex",
)
_STOP_TICKERS = {"THE", "AND", "FOR", "ALL", "HOT", "TIN", "MOI", "NAY", "NAO", "GIA"}


def _extract_query_terms(prompt: str) -> list[str]:
    terms: list[str] = []
    known = instruments()
    for raw in re.findall(r"\b[A-Za-z0-9]{3,6}\b", prompt):
        symbol = raw.upper()
        if symbol in _STOP_TICKERS or symbol in terms:
            continue
        if symbol in known or (raw.isupper() and any(ch.isalpha() for ch in raw)):
            terms.append(symbol)
    lowered = prompt.lower()
    for kw in _TOPIC_KEYWORDS:
        if kw in lowered and kw not in terms:
            terms.append(kw)
    return terms[:3]


def _compact_article(item: dict[str, Any]) -> dict[str, Any]:
    summary = str(item.get("summary") or "").strip()
    return {
        "article_id": item.get("article_id"),
        "headline": item.get("headline"),
        "summary": summary[:240],
        "source": item.get("source"),
        "published_at": item.get("published_at"),
        "region": item.get("region"),
        "category": item.get("category"),
        "sentiment": item.get("sentiment"),
        "impact": item.get("impact_level") or item.get("impact"),
        "tickers": item.get("tickers") or [],
        "url": item.get("url"),
    }


def _load_feed_safe(svc: NewsIntelligenceService) -> dict[str, Any]:
    in_test_isolation = bool(
        os.getenv("PYTEST_CURRENT_TEST") or os.getenv("PYTHON_DOTENV_DISABLED") == "1"
    )
    if not in_test_isolation:
        return svc.get_feed(limit=6, time_range_hours=72)
    with open_app_state_db() as conn:
        latest_run = svc._latest_run(conn)
        if latest_run is not None:
            return svc.get_feed(limit=6, time_range_hours=72)
        articles = svc._list_articles(
            conn, category=None, query=None, limit=6,
            time_range_hours=72, region=None, source_group=None,
        )
        clusters = cluster_articles(articles, limit=10)
        return {
            "as_of": svc._data_updated_at(conn),
            "data_updated_at": svc._data_updated_at(conn),
            "freshness": _freshness(latest_run),
            "today_brief": _build_today_brief(articles, clusters, limit=5),
            "pulse": {},
            "articles": [_article_payload(a) for a in articles],
        }


def build_news_evidence(
    article_id: str, prompt: str = ""
) -> tuple[str, dict[str, Any], list[dict[str, Any]]]:
    svc = NewsIntelligenceService()
    feed: dict[str, Any] = {}
    try:
        feed = _load_feed_safe(svc)
    except Exception:
        feed = {}

    latest_articles = [_compact_article(a) for a in (feed.get("articles") or [])[:6]]
    matched: list[dict[str, Any]] = []
    seen_ids: set[str] = set()
    terms = _extract_query_terms(prompt)
    if terms:
        try:
            with open_app_state_db() as conn:
                for term in terms:
                    hits = svc._list_articles(
                        conn, category=None, query=term, limit=4,
                        time_range_hours=168, region=None, source_group=None,
                    )
                    for art in hits:
                        if art.article_id not in seen_ids:
                            seen_ids.add(art.article_id)
                            matched.append(_compact_article(_article_payload(art)))
                            if len(matched) >= 6:
                                break
        except Exception:
            pass

    evidence: dict[str, Any] = {
        "as_of": feed.get("as_of"),
        "data_updated_at": feed.get("data_updated_at"),
        "freshness": feed.get("freshness"),
        "today_brief": (feed.get("today_brief") or [])[:5],
        "pulse": feed.get("pulse") or {},
        "latest_articles": latest_articles,
        "matched_articles": matched,
        "query_terms": terms,
    }
    citations: list[dict[str, Any]] = []
    subject = "Tin tức mới nhất"

    # The news screen always supplies its currently highlighted article. A
    # question naming a ticker/topic can refer to a different story entirely.
    article_question = re.search(r"\b(?:bài|tin|bản tin|sự kiện|nguồn)(?: viết)? (?:này|đang (?:mở|đọc))\b|\bthis (?:article|story)\b", prompt, re.I)
    use_selected = bool(article_id) and (not terms or bool(article_question))
    if terms and not use_selected:
        subject = ", ".join(terms)
    if use_selected:
        detail = svc.get_article_detail(article_id)
        if detail:
            art = detail["article"]
            evidence["selected_article"] = _compact_article(art)
            subject = str(art.get("headline") or subject)[:180]
            url = detail.get("original_source") or art.get("url")
            citations.append({"label": str(art.get("source") or "Bài đang đọc"), "url": url})

    for item in (matched if terms else latest_articles):
        if len(citations) >= 4:
            break
        url = item.get("url")
        if url and all(c.get("url") != url for c in citations):
            pub = str(item.get("published_at") or "")[:10]
            src = str(item.get("source") or "Nguồn tin")
            citations.append({"label": f"{src} · {pub}" if pub else src, "url": url})

    if not citations:
        citations = [{"label": "Bảng tin Northstar", "url": None}]
    return subject, evidence, citations
