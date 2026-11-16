from __future__ import annotations

from typing import Any

from fastapi import HTTPException

from risk_dashboard.modules.financials_product.application.income_helpers import (
    _calculated_ratio,
    _growth_ratio,
    _number_or_none,
    _previous_period,
    _same_period_last_year,
)
from risk_dashboard.modules.financials_product.application.income_statement_kpis import (
    _income_data_quality,
    _income_kpis,
    _income_margin_point,
    _income_table_rows,
    _income_trend_point,
)
from risk_dashboard.schemas.financials import FinancialDataset


def _build_income_statement_model(
    dataset: FinancialDataset,
    *,
    period: str | None = None,
    start_period: str | None = None,
    end_period: str | None = None,
    period_type: str | None = None,
    compare_with: str = "same_period_last_year",
    unit: str = "ty_vnd",
) -> dict[str, Any]:
    raw_periods = [p.model_dump(mode="json") for p in dataset.periods]
    periods = sorted(raw_periods, key=lambda item: (item.get("year") or 0, item.get("quarter") or 0, str(item.get("period") or "")))
    periods = _filter_income_periods(periods, start_period=start_period, end_period=end_period, period_type=period_type)
    if not periods:
        raise HTTPException(status_code=404, detail={"message": "Không có kỳ BCTC phù hợp cho tab Kết quả kinh doanh."})

    enriched = [_enrich_income_period(item) for item in periods]
    current = _select_income_period(enriched, period)
    previous = _previous_period(enriched, current)
    yoy_ref = _same_period_last_year(enriched, current)
    compare_ref = previous if compare_with == "previous_period" else yoy_ref

    return {
        "company": {
            "id": dataset.ticker.lower(),
            "name": dataset.company_name or f"CTCP {dataset.ticker}",
            "ticker": dataset.ticker,
            "industry": dataset.industry,
            "exchange": dataset.exchange,
        },
        "period_type": "quarter" if current.get("quarter") else "year",
        "periods": enriched[-8:],
        "current_period": current,
        "compare_period": compare_ref,
        "kpis": _income_kpis(current, previous=previous, yoy_ref=yoy_ref, compare_ref=compare_ref),
        "table_rows": _income_table_rows(enriched[-8:]),
        "trend_series": [
            {"key": "revenue", "label": "Doanh thu thuần", "type": "bar"},
            {"key": "cogs", "label": "Giá vốn hàng bán", "type": "bar"},
            {"key": "gross_profit", "label": "Lợi nhuận gộp", "type": "line"},
            {"key": "operating_profit", "label": "Lợi nhuận hoạt động", "type": "line"},
            {"key": "net_profit", "label": "LNST", "type": "line"},
        ],
        "trend_points": [_income_trend_point(item) for item in enriched[-12:]],
        "margin_series": [
            {"key": "gross_margin", "label": "Biên gộp", "type": "line"},
            {"key": "operating_margin", "label": "Biên hoạt động", "type": "line"},
            {"key": "net_margin", "label": "Biên ròng", "type": "line"},
        ],
        "margin_points": [_income_margin_point(item) for item in enriched[-12:]],
        "insights": _income_rule_insights(current, previous=previous, yoy_ref=yoy_ref),
        "data_quality": _income_data_quality(enriched),
        "unit": unit,
    }


def _filter_income_periods(
    periods: list[dict[str, Any]],
    *,
    start_period: str | None,
    end_period: str | None,
    period_type: str | None,
) -> list[dict[str, Any]]:
    filtered = []
    for item in periods:
        item_period = str(item.get("period") or "")
        if period_type == "quarter" and not item.get("quarter"):
            continue
        if period_type == "year" and item.get("quarter"):
            continue
        if start_period and item_period < start_period:
            continue
        if end_period and item_period > end_period:
            continue
        filtered.append(item)
    return filtered


def _select_income_period(periods: list[dict[str, Any]], period: str | None) -> dict[str, Any]:
    if period:
        for item in periods:
            if item.get("period") == period:
                return item
        raise HTTPException(status_code=404, detail={"message": f"Không tìm thấy kỳ báo cáo {period}."})
    return periods[-1]


def _enrich_income_period(item: dict[str, Any]) -> dict[str, Any]:
    revenue = _number_or_none(item.get("revenue"))
    gross_profit_reported = _number_or_none(item.get("gross_profit"))
    cogs = _number_or_none(item.get("cogs"))
    if cogs is None and revenue is not None and gross_profit_reported is not None:
        cogs = revenue - gross_profit_reported
        cogs_source = "calculated_from_revenue_minus_gross_profit"
    elif cogs is not None:
        cogs_source = "reported"
    else:
        cogs_source = "missing"

    if gross_profit_reported is not None:
        gross_profit, gross_profit_source = gross_profit_reported, "reported"
    elif revenue is not None and cogs is not None:
        gross_profit, gross_profit_source = revenue - cogs, "calculated"
    else:
        gross_profit, gross_profit_source = None, "insufficient_data"

    operating_profit = _number_or_none(item.get("operating_profit") or item.get("ebit"))
    ebit = _number_or_none(item.get("ebit") or operating_profit)
    net_profit = _number_or_none(item.get("net_profit") or item.get("net_income"))
    return {
        **item,
        "cogs": cogs,
        "cogs_source": cogs_source,
        "gross_profit": gross_profit,
        "gross_profit_source": gross_profit_source,
        "operating_profit": operating_profit,
        "ebit": ebit,
        "net_profit": net_profit,
        "gross_margin": _calculated_ratio(gross_profit, revenue, "gross_margin", "gross_profit / revenue"),
        "operating_margin": _calculated_ratio(operating_profit, revenue, "operating_margin", "operating_profit / revenue"),
        "net_margin": _calculated_ratio(net_profit, revenue, "net_margin", "net_profit / revenue"),
    }


def _income_rule_insights(
    current: dict[str, Any],
    *,
    previous: dict[str, Any] | None,
    yoy_ref: dict[str, Any] | None,
) -> list[dict[str, Any]]:
    revenue_yoy = _growth_ratio(current.get("revenue"), (yoy_ref or {}).get("revenue"))
    net_profit_yoy = _growth_ratio(current.get("net_profit"), (yoy_ref or {}).get("net_profit"))
    cogs_yoy = _growth_ratio(current.get("cogs"), (yoy_ref or {}).get("cogs"))
    fin_exp_yoy = _growth_ratio(current.get("financial_expense"), (yoy_ref or {}).get("financial_expense"))
    gm_cur = (current.get("gross_margin") or {}).get("value")
    gm_prev = ((previous or {}).get("gross_margin") or {}).get("value")
    rules = []
    if revenue_yoy is not None and revenue_yoy > 0:
        rules.append(_insight("revenue_growth_positive", "Doanh thu tăng so với cùng kỳ, cho thấy quy mô hoạt động có sự mở rộng.", "info", {"revenue_yoy_growth": revenue_yoy}))
    if None not in (net_profit_yoy, revenue_yoy) and net_profit_yoy > revenue_yoy:
        rules.append(_insight("net_profit_growth_faster_than_revenue", "LNST tăng nhanh hơn doanh thu, có thể cho thấy hiệu quả sinh lời được cải thiện hoặc chi phí được kiểm soát tốt hơn.", "positive", {"net_profit_yoy_growth": net_profit_yoy, "revenue_yoy_growth": revenue_yoy}))
    if None not in (cogs_yoy, revenue_yoy) and cogs_yoy > revenue_yoy:
        rules.append(_insight("cogs_growth_faster_than_revenue", "Giá vốn tăng nhanh hơn doanh thu, cần kiểm tra áp lực chi phí đầu vào hoặc thay đổi cơ cấu sản phẩm.", "warning", {"cogs_yoy_growth": cogs_yoy, "revenue_yoy_growth": revenue_yoy}))
    if None not in (gm_cur, gm_prev) and gm_cur < gm_prev:
        rules.append(_insight("gross_margin_decline", "Biên lợi nhuận gộp giảm so với kỳ trước, cần phân tích nguyên nhân từ giá vốn hoặc giá bán.", "warning", {"gross_margin_current": gm_cur, "gross_margin_previous": gm_prev}))
    if None not in (revenue_yoy, net_profit_yoy) and revenue_yoy > 0 and net_profit_yoy < 0:
        rules.append(_insight("revenue_up_profit_down", "Doanh thu tăng nhưng lợi nhuận sau thuế giảm, cần kiểm tra chi phí, biên lợi nhuận và yếu tố bất thường.", "risk", {"revenue_yoy_growth": revenue_yoy, "net_profit_yoy_growth": net_profit_yoy}))
    if None not in (fin_exp_yoy, revenue_yoy) and fin_exp_yoy > revenue_yoy:
        rules.append(_insight("financial_expense_increase", "Chi phí tài chính tăng nhanh hơn doanh thu, có thể ảnh hưởng đến lợi nhuận ròng.", "warning", {"financial_expense_yoy_growth": fin_exp_yoy, "revenue_yoy_growth": revenue_yoy}))
    return rules


def _insight(rule_id: str, message: str, severity: str, evidence: dict[str, Any]) -> dict[str, Any]:
    return {"rule_id": rule_id, "message": message, "severity": severity, "evidence_json": evidence, "scope": "educational_analysis"}
