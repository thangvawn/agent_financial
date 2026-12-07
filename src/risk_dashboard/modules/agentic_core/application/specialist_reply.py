"""Ground each specialist in its own product data and server-built transcript."""
from __future__ import annotations

import inspect
import os
from collections.abc import AsyncIterator
from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, Field
from starlette.concurrency import run_in_threadpool

from risk_dashboard.data.financials import load_cached_financial_dataset
from risk_dashboard.modules.financials_product.application.company_workspace import (
    build_company_financial_workspace,
)
from risk_dashboard.modules.financials_product.domain.formula_registry import (
    list_approved_formulas,
)
from risk_dashboard.modules.market_portfolio.domain.agent_policy import check_advisory_safety

from .news_grounding import build_news_evidence
from .specialist_context import (
    build_learn_evidence,
    build_market_evidence,
    build_specialist_messages,
)
from .specialist_prompts import (
    COMMON_CONVERSATION_RULES,
    MARKET_ADVISORY_NOTE,
    SPECIALIST_PROMPTS,
    call_openai_resilient,
    stream_openai_resilient,
)


class BctcContext(BaseModel):
    model_config = ConfigDict(extra="forbid")
    ticker: str = Field(pattern=r"^[A-Z0-9]{1,10}$")
    period_mode: Literal["year", "quarter"] = "quarter"
    period: str = Field(default="", max_length=32)
    metric: str = Field(default="", max_length=100)
    scenario: bool = False


class NewsContext(BaseModel):
    model_config = ConfigDict(extra="forbid")
    article_id: str = Field(default="", max_length=200)


def _report(ctx):
    subject = " · ".join(filter(None, [ctx.ticker, ctx.period, ctx.metric]))
    dataset = load_cached_financial_dataset(ctx.ticker)
    if dataset is None:
        return subject, {}, []
    book = build_company_financial_workspace(dataset, period_mode=ctx.period_mode, limit=20)
    prov = book["data_provenance"]
    evidence = {k: book[k] for k in ("company", "controls", "headline_metrics", "trend")}
    evidence.update(view=ctx.model_dump(), provider=prov["provider"], fetched_at=prov["fetched_at"])
    evidence["approved_formulas"] = [
        {"id": f.formula_id, "name": f.display_name, "expr": f.expression}
        for f in list_approved_formulas()
    ]
    evidence["selected_rows"] = [
        r for g in book["statements"].values()
        for r in g.get("rows", []) if ctx.metric and r.get("key") == ctx.metric
    ]
    if ctx.metric and ctx.period and not ctx.scenario:
        rows = [*evidence["selected_rows"], *book["trend"]["series"]]
        for group in book["ratio_groups"]:
            rows.extend(group["metrics"])
        units = {row["key"]: row["unit"] for row in rows if row.get("unit")}
        unit = units.get(ctx.metric, book["company"].get("currency") or "VND")
        cell = {"period": ctx.period, "metric": ctx.metric, "unit": unit, "value": None,
                "provider": prov.get("period_sources", {}).get(ctx.period) or prov["provider"],
                "fetched_at": prov.get("period_fetched_at", {}).get(ctx.period) or prov["fetched_at"]}
        for row in rows:
            if row.get("key") != ctx.metric:
                continue
            value = next((v["value"] for v in (row.get("values") or row.get("series") or [])
                          if v["period"] == ctx.period and v["value"] is not None), None)
            if value is not None:
                cell.update(value=value, label=row.get("label") or ctx.metric)
                break
        evidence["selected_cell"] = cell
    return subject, evidence, [{"label": f"BCTC {ctx.ticker} · {prov['provider']}", "url": None}]


def _article(ctx, prompt: str = ""):
    return build_news_evidence(ctx.article_id, prompt)


def _sanitize_learn_prompt(prompt: str) -> str:
    from risk_dashboard.modules.ai_tutor.domain.teaching_policy import sanitize_conversation_input

    return sanitize_conversation_input(prompt)


def _guard_market_answer(answer: str) -> str:
    if not check_advisory_safety(answer):
        return answer
    prefix = "Phân tích rủi ro & cơ cấu danh mục (không phải khuyến nghị giao dịch):\n"
    return prefix + answer + MARKET_ADVISORY_NOTE


def _load_news_context(ctx, prompt: str):
    if len(inspect.signature(_article).parameters) >= 2:
        return _article(ctx, prompt)
    return _article(ctx)


def _agent_setup(agent: str, owner: str, prompt: str = ""):
    if agent == "bctc":
        return _report, SPECIALIST_PROMPTS["bctc"], "Chưa có số liệu báo cáo đang mở."
    if agent == "market":
        return (
            lambda ctx: build_market_evidence(ctx, owner, prompt),
            SPECIALIST_PROMPTS["market"],
            "Đang xem Thị trường & Danh mục mô phỏng. Hãy hỏi về diễn biến chỉ số, mã cổ phiếu hoặc rủi ro danh mục.",
        )
    if agent == "learn":
        return (
            lambda ctx: build_learn_evidence(ctx, owner, prompt),
            SPECIALIST_PROMPTS["learn"],
            "Hãy nêu khái niệm tài chính hoặc bài học bạn muốn hiểu sâu hơn.",
        )
    return (
        lambda ctx: _load_news_context(ctx, prompt),
        SPECIALIST_PROMPTS["news"],
        "Chọn một bài để đối chiếu nội dung và nguồn.",
    )


async def _prepare_turn(
    agent: str, prompt: str, context: Any, history: list[dict[str, str]], owner: str
):
    loader, instruction, default_fallback = _agent_setup(agent, owner, prompt)
    subject, evidence, citations = await run_in_threadpool(loader, context)
    fallback = default_fallback
    if agent == "bctc" and evidence:
        fallback = (
            f"Đang dùng BCTC {context.ticker} từ {evidence['provider']}. "
            "Hãy so sánh cùng chỉ tiêu, đơn vị và kỳ tương ứng."
        )
        cell = evidence.get("selected_cell")
        if cell:
            value = cell["value"]
            amount = f"{value:,.15g}" if value is not None else ""
            if value is not None and cell["unit"] == "VND":
                amount = f"{value:,.0f}".replace(",", ".")
            amount = f"{amount} {cell['unit']}" if value is not None else "chưa có giá trị từ nguồn"
            fallback = f"{context.ticker} · {cell['period']} · {cell.get('label') or cell['metric']}: {amount}. Nguồn: {cell['provider']}."
    elif agent == "news":
        latest = evidence.get("latest_articles") or evidence.get("recent_headlines") or []
        if evidence.get("selected_article"):
            art = evidence["selected_article"]
            fallback = art.get("summary") or art.get("headline") or default_fallback
        elif evidence.get("query_terms"):
            matches = evidence.get("matched_articles") or []
            terms = ", ".join(evidence["query_terms"])
            fallback = (f"Tin liên quan {terms}: " + " · ".join(a["headline"] for a in matches[:3])
                        if matches else f"Chưa tìm thấy bài phù hợp với {terms} trong 7 ngày gần đây.")
        elif latest:
            fallback = f"Đang tổng hợp {len(latest)} tin mới nhất trên Northstar."
        else:
            fallback = evidence.get("summary") or evidence.get("headline") or default_fallback
    elif agent == "learn" and evidence.get("total_lessons") is not None:
        counts = f"Học viện có {evidence['total_courses']} khóa học và {evidence['total_lessons']} bài."
        lesson = evidence.get("active_lesson") or {}
        fallback = f"{counts} {lesson.get('title') or ''} {lesson.get('summary') or ''}".strip()
    elif agent == "market" and isinstance(evidence.get("portfolio"), dict):
        p = evidence["portfolio"]
        cash = p.get("cash_balance")
        missing = ", ".join(p.get("missing_symbols") or [])
        if p.get("cash_ratio_pct") is None:
            fallback = f"Danh mục có {p.get('positions_count', 0)} vị thế. "
            if cash is not None:
                fallback += f"Tiền mặt: {cash:,.0f} {p.get('currency') or 'VND'}. "
            if missing:
                fallback += f"Thiếu giá {missing}. "
            fallback += "Chưa xác định được tỷ trọng tiền mặt hoặc mức tập trung của danh mục."
        else:
            fallback = (f"Danh mục mô phỏng hiện có {p.get('positions_count', 0)} vị thế, "
                        f"tỷ trọng tiền mặt {p['cash_ratio_pct']}%, mã lớn nhất: {p.get('top1_symbol') or 'chưa có'}.")
    clean_prompt = _sanitize_learn_prompt(prompt) if agent == "learn" else prompt
    messages = build_specialist_messages(
        instruction, COMMON_CONVERSATION_RULES, clean_prompt, evidence, history
    )
    return subject, citations, fallback, messages


async def domain_reply(agent, prompt, context, history, owner: str = ""):
    subject, citations, fallback, messages = await _prepare_turn(
        agent, prompt, context, history, owner
    )
    key = os.getenv("OPENAI_API_KEY", "").strip()
    if key:
        res = await call_openai_resilient(messages, key=key, max_tokens=2048)
        if res is not None:
            answer, used_model = res
            if agent == "market":
                answer = _guard_market_answer(answer)
            reply = {
                "source": "openai",
                "model": used_model,
                "answer": answer,
                "citations": citations,
            }
            return reply, subject
    return {"source": "domain_data", "answer": fallback, "citations": citations}, subject


async def stream_domain_reply(
    agent, prompt, context, history, owner: str = ""
) -> AsyncIterator[dict[str, Any]]:
    subject, citations, fallback, messages = await _prepare_turn(
        agent, prompt, context, history, owner
    )
    key = os.getenv("OPENAI_API_KEY", "").strip()
    used_model, chunks = "", []
    if key:
        async for kind, val in stream_openai_resilient(messages, key=key, max_tokens=2048):
            if kind == "meta":
                used_model = val
                yield {"type": "meta", "model": val, "subject": subject}
            elif kind == "interrupted":
                yield {"type": "interrupted", "detail": val}
                return
            elif kind == "delta":
                chunks.append(val)
                yield {"type": "delta", "delta": val}
    if chunks:
        raw_answer = "".join(chunks).strip()
        answer = _guard_market_answer(raw_answer) if agent == "market" else raw_answer
        if agent == "market" and len(answer) > len(raw_answer):
            yield {"type": "delta", "delta": MARKET_ADVISORY_NOTE}
        reply = {"source": "openai", "model": used_model, "answer": answer, "citations": citations}
        yield {"type": "done", "reply": reply, "subject": subject}
        return
    yield {"type": "meta", "model": "", "subject": subject}
    yield {"type": "delta", "delta": fallback}
    reply = {"source": "domain_data", "answer": fallback, "citations": citations}
    yield {"type": "done", "reply": reply, "subject": subject}
