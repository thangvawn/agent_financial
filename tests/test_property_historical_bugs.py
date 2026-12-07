"""Property-based tests for historical subscription calendar and news sentiment bugs.

Covers bug classes from:
- docs/project/memory/sessions/2026-11-18-logic-fixes.md (Pro calendar months, leap years)
- docs/project/memory/sessions/2026-11-02-news-fixes.md (VN sentiment negation & unknown)
"""
from __future__ import annotations

import random
from calendar import monthrange
from datetime import datetime, timezone

from risk_dashboard.modules.auth.application.subscription_service import _PLANS, _add_plan_term
from risk_dashboard.modules.news_intelligence.application.enrichment import enrich_article
from risk_dashboard.modules.news_intelligence.domain.entities import NewsArticle

SEED = 20261205


def _make_article(headline: str, summary: str = "") -> NewsArticle:
    now = datetime(2026, 11, 2, 10, 0, tzinfo=timezone.utc)
    return NewsArticle(
        article_id="prop-1",
        headline=headline,
        summary=summary,
        source="Test",
        source_id="test",
        source_tier=3,
        source_flag="local_media",
        region="VN",
        category="markets",
        url="https://example.test/prop",
        published_at=now.isoformat(),
        fetched_at=now.isoformat(),
        sort_ts=int(now.timestamp()),
        importance_score=50,
        importance_label="medium",
    )


def test_property_subscription_calendar_monotonic_and_clamped() -> None:
    rng = random.Random(SEED)
    edge_dates = [
        datetime(2024, 1, 31, 14, 30, tzinfo=timezone.utc),
        datetime(2024, 2, 29, 23, 59, tzinfo=timezone.utc),
        datetime(2025, 1, 31, 0, 0, tzinfo=timezone.utc),
        datetime(2025, 8, 31, 12, 15, tzinfo=timezone.utc),
        datetime(2026, 12, 31, 23, 59, tzinfo=timezone.utc),
    ]
    samples = list(edge_dates)
    for _ in range(120):
        y = rng.randint(2020, 2032)
        m = rng.randint(1, 12)
        d = rng.randint(1, monthrange(y, m)[1])
        samples.append(
            datetime(y, m, d, rng.randint(0, 23), rng.randint(0, 59), tzinfo=timezone.utc)
        )

    for plan_id, spec in _PLANS.items():
        months = spec["months"]
        for start in samples:
            end = _add_plan_term(start, plan_id)
            assert end > start
            assert (end.hour, end.minute, end.second) == (start.hour, start.minute, start.second)
            assert (end.year * 12 + end.month) - (start.year * 12 + start.month) == months
            assert end.day <= start.day
            assert end.day == min(start.day, monthrange(end.year, end.month)[1])

        # Monotonicity: ordering of start timestamps is preserved after adding term.
        ordered = sorted(samples)
        for earlier, later in zip(ordered, ordered[1:]):
            assert _add_plan_term(earlier, plan_id) <= _add_plan_term(later, plan_id)


def test_property_news_enrichment_deterministic_and_unknown_on_noise() -> None:
    rng = random.Random(SEED + 1)
    neutral_tokens = [
        "thông báo", "lịch họp", "cổ đông", "văn phòng", "chi nhánh",
        "hồ sơ", "biểu mẫu", "hội thảo", "tài liệu", "sự kiện",
    ]
    for _ in range(80):
        words = [rng.choice(neutral_tokens) for _ in range(rng.randint(3, 8))]
        headline = " ".join(words)
        a1 = enrich_article(_make_article(headline))
        a2 = enrich_article(_make_article(headline))
        assert a1.sentiment == a2.sentiment
        assert a1.sentiment == "unknown"


def test_property_news_negation_prevents_false_polarity() -> None:
    rng = random.Random(SEED + 2)
    prefixes = ["Doanh nghiệp", "Công ty", "Tập đoàn", "Quý này đơn vị"]
    negated_negative = ["không còn thua lỗ", "không thua lỗ", "chưa thua lỗ"]
    negated_positive = ["chưa tăng trưởng", "không tăng trưởng"]
    for _ in range(40):
        subject = rng.choice(prefixes)
        neg_art = enrich_article(_make_article(f"{subject} {rng.choice(negated_negative)}"))
        assert neg_art.sentiment != "negative"

        pos_art = enrich_article(_make_article(f"{subject} {rng.choice(negated_positive)}"))
        assert pos_art.sentiment != "positive"
