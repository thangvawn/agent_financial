"""Domain context schemas and grounded evidence builders for specialists."""
from __future__ import annotations

import json
from datetime import datetime, timedelta, timezone
from typing import Any

from pydantic import BaseModel, ConfigDict, Field


class MarketContext(BaseModel):
    model_config = ConfigDict(extra="forbid")

    tab: str = Field(default="thi_truong", max_length=40)
    symbol: str = Field(default="", max_length=20)
    exchange: str = Field(default="", max_length=20)


class LearnContext(BaseModel):
    model_config = ConfigDict(extra="forbid")

    subtab: str = Field(default="courses", max_length=40)
    course_id: str = Field(default="", max_length=80)
    lesson_id: str = Field(default="", max_length=80)
    topic: str = Field(default="", max_length=120)
    courses: list[dict[str, Any]] = Field(default_factory=list, max_length=30)


def _compute_portfolio_risk(summary: dict[str, Any]) -> dict[str, Any]:
    positions = summary.get("positions") or []
    cash = float(summary.get("cash_balance") or 0.0)
    known_mv = float(summary.get("known_market_value") or 0.0)
    missing = list(summary.get("missing_symbols") or [])
    for position in positions:
        if position.get("market_value") is None and position.get("symbol") and position["symbol"] not in missing:
            missing.append(position["symbol"])
    complete = not missing and summary.get("valuation_status") != "incomplete"
    denom = float(summary.get("equity") or 0) if complete else 0
    cash_ratio_pct = round((cash / denom) * 100.0, 2) if denom > 0 else None
    invested_ratio_pct = round((known_mv / denom) * 100.0, 2) if denom > 0 else None

    top1_symbol = None
    top1_weight_pct = None
    concentration_flag = "unknown"
    valued = [p for p in positions if isinstance(p.get("market_value"), (int, float))]
    if valued and denom > 0:
        biggest = max(valued, key=lambda p: float(p["market_value"]))
        top1_symbol = biggest.get("symbol")
        top1_weight_pct = round((float(biggest["market_value"]) / denom) * 100.0, 2)
        if top1_weight_pct >= 35.0:
            concentration_flag = "high"
        elif top1_weight_pct >= 20.0:
            concentration_flag = "moderate"
        else:
            concentration_flag = "diversified"
    return {
        "currency": summary.get("currency"),
        "cash_balance": summary.get("cash_balance"),
        "equity": summary.get("equity"),
        "cash_ratio_pct": cash_ratio_pct,
        "invested_ratio_pct": invested_ratio_pct,
        "top1_symbol": top1_symbol,
        "top1_weight_pct": top1_weight_pct,
        "concentration_flag": concentration_flag,
        "valuation_status": summary.get("valuation_status"),
        "missing_symbols": missing,
        "total_pnl_pct": summary.get("total_pnl_pct"),
        "positions_count": len(positions),
        "top_positions": positions[:8],
    }


def build_market_evidence(
    ctx: MarketContext, owner: str, prompt: str = ""
) -> tuple[str, dict[str, Any], list[dict[str, Any]]]:
    subject = ctx.symbol.strip().upper() or "Thị trường & Danh mục"
    evidence: dict[str, Any] = {
        "view": ctx.model_dump(),
        "disclaimer": (
            "Chỉ phục vụ phân tích rủi ro & mô phỏng danh mục giấy, không khuyến nghị mua/bán."
        ),
    }
    try:
        from .market_grounding import build_vn_market_snapshot_evidence

        evidence["market_snapshot"] = build_vn_market_snapshot_evidence(
            prompt=prompt, symbol=ctx.symbol
        )
    except Exception:
        evidence["market_snapshot_status"] = "unavailable"
    if owner:
        try:
            from risk_dashboard.modules.market_portfolio.application.services import (
                MarketPortfolioService,
            )

            svc = MarketPortfolioService()
            summary = svc.portfolio_summary(owner)
            watchlist = svc.list_watchlist(owner)
            evidence["portfolio"] = _compute_portfolio_risk(summary)
            evidence["watchlist_symbols"] = [
                item.get("symbol") for item in watchlist[:12] if item.get("symbol")
            ]
        except Exception:
            evidence["portfolio_status"] = "unavailable"
    return subject, evidence, [{"label": "Bảng giá VN30 & Danh mục giấy", "url": None}]


def build_learn_evidence(
    ctx: LearnContext, owner: str, prompt: str = ""
) -> tuple[str, dict[str, Any], list[dict[str, Any]]]:
    from .learn_grounding import build_learn_evidence as _build_learn

    return _build_learn(ctx, owner, prompt)


def build_specialist_messages(
    instruction: str,
    common_rules: str,
    clean_prompt: str,
    evidence: Any,
    history: list[dict[str, str]],
) -> list[dict[str, str]]:
    vn_now = datetime.now(timezone(timedelta(hours=7))).strftime("%Y-%m-%d %H:%M (UTC+7)")
    bg_json = json.dumps(evidence, ensure_ascii=False)
    sys_msg = (
        f"{instruction}\nThời điểm hiện tại: {vn_now}.{common_rules}\n\n"
        "Ngữ cảnh màn hình hiện tại (chỉ dùng khi câu hỏi liên quan, "
        f"KHÔNG tự ý liệt kê khi người dùng chỉ chào hỏi):\n{bg_json}"
    )
    return [
        {"role": "system", "content": sys_msg},
        *history,
        {"role": "user", "content": clean_prompt},
    ]


def build_news_digest_evidence() -> tuple[str, dict[str, Any], list[dict[str, Any]]]:
    items: list[dict[str, Any]] = []
    try:
        from risk_dashboard.modules.news_intelligence.application.services import (
            NewsIntelligenceService,
        )
        from risk_dashboard.platform.database import open_app_state_db

        svc = NewsIntelligenceService()
        with open_app_state_db() as conn:
            articles = svc._list_articles(
                conn,
                category=None,
                query=None,
                limit=6,
                time_range_hours=72,
                region=None,
                source_group=None,
            )
        items = [
            {
                "article_id": a.article_id,
                "headline": a.headline,
                "source": a.source,
                "published_at": a.published_at,
                "region": a.region,
                "category": a.category,
                "sentiment": getattr(a, "sentiment", None),
            }
            for a in articles[:6]
        ]
    except Exception:
        items = []
    return (
        "Tổng hợp tin tức",
        {"recent_headlines": items, "count": len(items)},
        [{"label": "Bảng tin đã lưu trên Northstar", "url": None}],
    )
