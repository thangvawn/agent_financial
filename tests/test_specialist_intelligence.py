"""Tests for specialist prompts, resilient model fallback, and rich domain grounding."""
from __future__ import annotations

import asyncio
from datetime import datetime, timezone

import httpx
import pytest

from risk_dashboard.modules.agentic_core.application import (
    news_grounding,
    specialist_context,
    specialist_reply,
)
from risk_dashboard.modules.agentic_core.application.specialist_prompts import (
    SPECIALIST_PROMPTS,
    call_openai_resilient,
    model_candidates,
    openai_chat_url,
)
from risk_dashboard.modules.news_intelligence.application.services import NewsIntelligenceService
from risk_dashboard.modules.news_intelligence.domain.entities import NewsArticle
from risk_dashboard.platform.database import (
    clear_db_path_cache,
    clear_migration_cache,
    open_app_state_db,
)


@pytest.fixture(autouse=True)
def _isolated_db(tmp_path, monkeypatch):
    db_path = str(tmp_path / "specialist_intel.db")
    monkeypatch.setenv("RISK_DASHBOARD_DB_PATH", db_path)
    monkeypatch.setenv("RISK_DASHBOARD_APP_STATE_DB", db_path)
    monkeypatch.setenv("RISK_DASHBOARD_SQLITE", db_path)
    clear_db_path_cache()
    clear_migration_cache()
    yield
    clear_db_path_cache()
    clear_migration_cache()


def test_openai_url_and_model_candidates_env_handling(monkeypatch) -> None:
    monkeypatch.delenv("OPENAI_BASE_URL", raising=False)
    assert openai_chat_url() == "https://api.openai.com/v1/chat/completions"

    monkeypatch.setenv("OPENAI_BASE_URL", "https://proxy.example.test/v1/")
    assert openai_chat_url() == "https://proxy.example.test/v1/chat/completions"

    monkeypatch.delenv("OPENAI_MODEL", raising=False)
    monkeypatch.delenv("OPENAI_FALLBACK_MODELS", raising=False)
    assert model_candidates()[0] == "gpt-6-luna"

    monkeypatch.setenv("OPENAI_MODEL", "gpt-6-luna")
    monkeypatch.setenv("OPENAI_FALLBACK_MODELS", "gpt-4o-mini, gpt-6-luna, gpt-4.1-mini")
    assert model_candidates() == ["gpt-6-luna", "gpt-4o-mini", "gpt-4.1-mini"]


def test_call_openai_resilient_falls_back_on_unsupported_model(monkeypatch) -> None:
    monkeypatch.setenv("OPENAI_MODEL", "gpt-6-luna")
    monkeypatch.setenv("OPENAI_FALLBACK_MODELS", "gpt-4o-mini")
    seen_models: list[str] = []

    async def fake_post(self, url, **kwargs):
        del url
        model = kwargs["json"]["model"]
        seen_models.append(model)
        req = httpx.Request("POST", "https://api.openai.com/v1/chat/completions")
        if model == "gpt-6-luna":
            return httpx.Response(404, json={"error": {"message": "model_not_found"}}, request=req)
        return httpx.Response(
            200,
            json={"choices": [{"message": {"content": "Trả lời từ model dự phòng"}}]},
            request=req,
        )

    monkeypatch.setattr(httpx.AsyncClient, "post", fake_post)
    result = asyncio.run(
        call_openai_resilient([{"role": "user", "content": "Xin chào"}], key="sk-test")
    )
    assert seen_models == ["gpt-6-luna", "gpt-4o-mini"]
    assert result == ("Trả lời từ model dự phòng", "gpt-4o-mini")


def test_specialist_prompts_distinct_and_nonempty() -> None:
    assert set(SPECIALIST_PROMPTS) == {"bctc", "news", "market", "learn"}
    assert len(set(SPECIALIST_PROMPTS.values())) == 4
    for text in SPECIALIST_PROMPTS.values():
        assert len(text.strip()) >= 80


def test_compute_portfolio_risk_metrics_deterministic() -> None:
    summary = {
        "currency": "VND",
        "cash_balance": 200_000_000.0,
        "known_market_value": 800_000_000.0,
        "equity": 1_000_000_000.0,
        "valuation_status": "complete",
        "missing_symbols": [],
        "total_pnl_pct": 12.5,
        "positions": [
            {"symbol": "FPT", "market_value": 500_000_000.0},
            {"symbol": "VCB", "market_value": 300_000_000.0},
        ],
    }
    risk = specialist_context._compute_portfolio_risk(summary)
    assert risk["cash_ratio_pct"] == 20.0
    assert risk["invested_ratio_pct"] == 80.0
    assert risk["top1_symbol"] == "FPT"
    assert risk["top1_weight_pct"] == 50.0
    assert risk["concentration_flag"] == "high"

    empty_risk = specialist_context._compute_portfolio_risk({"positions": []})
    assert empty_risk["cash_ratio_pct"] is None
    assert empty_risk["concentration_flag"] == "diversified"


def test_domain_reply_enriches_bctc_news_and_learn_contexts(monkeypatch) -> None:
    monkeypatch.setenv("OPENAI_API_KEY", "sk-test")
    captured_messages: list[list[dict]] = []

    async def fake_post(self, url, **kwargs):
        del url
        msgs = kwargs["json"]["messages"]
        captured_messages.append(msgs)
        return httpx.Response(
            200,
            json={"choices": [{"message": {"content": "Phản hồi thông minh"}}]},
            request=httpx.Request("POST", "https://api.openai.com/v1/chat/completions"),
        )

    monkeypatch.setattr(httpx.AsyncClient, "post", fake_post)

    # News with empty article_id still constructs latest-news digest safely in system context.
    reply_news, subj_news = asyncio.run(
        specialist_reply.domain_reply(
            "news", "Hôm nay có tin gì nổi bật?", specialist_reply.NewsContext(), []
        )
    )
    assert reply_news["source"] == "openai"
    assert subj_news == "Tin tức mới nhất"
    assert "latest_articles" in captured_messages[-1][0]["content"]
    assert "matched_articles" in captured_messages[-1][0]["content"]
    assert captured_messages[-1][-1]["content"] == "Hôm nay có tin gì nổi bật?"

    # Learn with empty course/lesson safely builds course catalog context in system message.
    reply_learn, _ = asyncio.run(
        specialist_reply.domain_reply(
            "learn",
            "Nên học khóa nào trước?",
            specialist_context.LearnContext(),
            [],
        )
    )
    assert reply_learn["source"] == "openai"
    assert '"view"' in captured_messages[-1][0]["content"]
    assert captured_messages[-1][-1]["content"] == "Nên học khóa nào trước?"


def test_build_news_evidence_retrieves_latest_and_matched_articles() -> None:
    now = datetime.now(timezone.utc)
    svc = NewsIntelligenceService()
    with open_app_state_db() as conn:
        for aid, headline, summary, tickers in (
            ("art-fpt-1", "FPT ký hợp đồng chuyển đổi số mới tại Nhật Bản",
             "Doanh thu mảng công nghệ tăng trưởng tích cực trong quý mới.", ("FPT",)),
            ("art-macro-2", "Ngân hàng Nhà nước điều hành tỷ giá ổn định",
             "Thanh khoản liên ngân hàng duy trì ở mức dồi dào.", ("VCB",)),
        ):
            svc._upsert_article(conn, NewsArticle(
                article_id=aid, headline=headline, summary=summary, source="VnExpress",
                source_id="vnexpress", source_tier=1, source_flag="local_media", region="VN",
                category="markets", url=f"https://example.test/{aid}",
                published_at=now.isoformat(), fetched_at=now.isoformat(),
                sort_ts=int(now.timestamp()), tickers=tickers,
                importance_score=85, importance_label="high",
            ))

    subject, evidence, citations = news_grounding.build_news_evidence(
        "", "Tin tức mới nhất về FPT hôm nay"
    )
    assert subject == "Tin tức mới nhất"
    assert any(a["article_id"] == "art-fpt-1" for a in evidence["matched_articles"])
    assert len(evidence["latest_articles"]) == 2
    assert any(c["url"] == "https://example.test/art-fpt-1" for c in citations)

    subj_sel, ev_sel, cit_sel = news_grounding.build_news_evidence("art-fpt-1", "Phân tích")
    assert "FPT" in subj_sel
    assert ev_sel["selected_article"]["article_id"] == "art-fpt-1"
    assert cit_sel[0]["url"] == "https://example.test/art-fpt-1"
