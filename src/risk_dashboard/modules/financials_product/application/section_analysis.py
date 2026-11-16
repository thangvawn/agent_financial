from __future__ import annotations

from typing import Any

from risk_dashboard.modules.financials_product.application.section_statements import (
    _pick_period_fields,
    _safe_pct,
    _statement_row,
)


def _ratio(label: str, value: Any, unit: str) -> dict[str, Any]:
    return {"label": label, "value": value, "unit": unit}


def _common_size(label: str, value: Any, base: Any) -> dict[str, Any]:
    return {"label": label, "value": value, "base": base, "percentage": _safe_pct(value, base)}


def _card(label: str, value: Any, growth_key: str, summary: dict[str, Any]) -> dict[str, Any]:
    growth = summary.get(growth_key)
    return {"label": label, "value": value, "unit": "VND", "growth_pct": growth, "note": "YoY" if growth is not None else None}


def _summary_cards(summary: dict[str, Any]) -> list[dict[str, Any]]:
    return [
        _card("Doanh thu thuần", summary.get("revenue"), "revenue_growth_yoy_pct", summary),
        _card("LNST", summary.get("net_income"), "net_income_growth_yoy_pct", summary),
        {"label": "Biên lợi nhuận ròng", "value": summary.get("net_margin_pct"), "unit": "%", "note": "Net margin"},
        {"label": "ROE", "value": summary.get("roe_pct"), "unit": "%", "note": "TTM / latest available"},
        {"label": "CFO / Dòng tiền KD", "value": summary.get("operating_cash_flow") or summary.get("ocf_ttm"), "unit": "VND", "note": f"{summary.get('ocf_to_net_income') or 'n/a'}x OCF/LNST"},
        {"label": "Debt / Equity", "value": summary.get("debt_to_equity"), "unit": "x", "note": "Đòn bẩy tài chính"},
    ]


def _ai_summary_bullets(analysis: dict[str, Any]) -> list[dict[str, str]]:
    bullets = [{"tone": "good", "text": item} for item in (analysis.get("highlights") or [])[:4]]
    if bullets:
        return bullets
    summary = analysis.get("summary") or {}
    return [
        {"tone": "good", "text": f"Doanh thu YoY: {summary.get('revenue_growth_yoy_pct') or 'n/a'}%."},
        {"tone": "good", "text": f"Biên ròng hiện ở mức {summary.get('net_margin_pct') or 'n/a'}%."},
        {"tone": "warn", "text": f"Debt/Equity: {summary.get('debt_to_equity') or 'n/a'}."},
    ]


def _overview_section(context: dict[str, Any]) -> dict[str, Any]:
    analysis = context["analysis"]
    summary = analysis.get("summary") or {}
    return {
        "title": "Tổng quan",
        "learning_goals": ["Hiểu xu hướng doanh thu và lợi nhuận.", "Đánh giá chất lượng lợi nhuận qua dòng tiền.", "Nhận diện rủi ro tài chính nổi bật."],
        "company": {"ticker": analysis["ticker"], "name": analysis.get("company_name") or f"CTCP {analysis['ticker']}", "exchange": analysis.get("exchange"), "industry": analysis.get("industry"), "period": analysis.get("latest_period")},
        "summary_cards": _summary_cards(summary),
        "ai_summary": _ai_summary_bullets(analysis),
        "health_radar": analysis.get("health_radar") or {},
        "highlights": analysis.get("highlights") or [],
    }


def _income_statement_section(context: dict[str, Any]) -> dict[str, Any]:
    latest, previous = context["latest"], context["previous"]
    summary = context["analysis"].get("summary") or {}
    return {
        "title": "Kết quả kinh doanh",
        "table": [_statement_row("Doanh thu thuần", "revenue", latest, previous), _statement_row("Lợi nhuận gộp", "gross_profit", latest, previous), _statement_row("Lợi nhuận HĐKD", "operating_profit", latest, previous), _statement_row("LNST", "net_income", latest, previous)],
        "chart": {"type": "combo", "x_key": "period", "series": [{"key": "revenue", "label": "Doanh thu thuần", "type": "bar"}, {"key": "net_income", "label": "LNST", "type": "bar"}, {"key": "net_margin_pct", "label": "Biên ròng", "type": "line"}], "points": _pick_period_fields(context["periods"], ["period", "year", "quarter", "revenue", "net_income"])},
        "margin_analysis": context["quality"].get("margin_analysis") or {},
        "insights": [f"Doanh thu YoY: {summary.get('revenue_growth_yoy_pct') or 'n/a'}%.", f"LNST YoY: {summary.get('net_income_growth_yoy_pct') or 'n/a'}%.", "So sánh biên lợi nhuận để phân biệt tăng trưởng chất lượng và tăng trưởng doanh thu đơn thuần."],
    }


def _balance_sheet_section(context: dict[str, Any]) -> dict[str, Any]:
    balance, latest, previous = context["balance"], context["latest"], context["previous"]
    return {
        "title": "Bảng cân đối kế toán",
        "table": [_statement_row("Tổng tài sản", "total_assets", latest, previous), _statement_row("Nợ phải trả", "total_liabilities", latest, previous), _statement_row("Vốn chủ sở hữu", "equity", latest, previous), _statement_row("Tiền & tương đương", "cash", latest, previous), _statement_row("Hàng tồn kho", "inventory", latest, previous), _statement_row("Phải thu", "receivables", latest, previous)],
        "composition": {"assets": (balance or {}).get("asset_items", []), "funding": (balance or {}).get("funding_items", [])},
        "ratios": (balance or {}).get("ratios", {}),
        "interpretation": (balance or {}).get("interpretation", {}),
        "red_flags": (balance or {}).get("red_flags", []),
    }


def _cash_flow_section(context: dict[str, Any]) -> dict[str, Any]:
    latest, previous = context["latest"], context["previous"]
    cash_quality = context["quality"].get("cash_flow_quality") or {}
    return {
        "title": "Lưu chuyển tiền tệ",
        "table": [_statement_row("CFO", "operating_cash_flow", latest, previous), _statement_row("CFI", "investing_cash_flow", latest, previous), _statement_row("CFF", "financing_cash_flow", latest, previous), _statement_row("CAPEX", "capex", latest, previous)],
        "cash_flow_quality": cash_quality,
        "formulas": cash_quality.get("formulas", {}),
        "insights": ["Ưu tiên đọc CFO so với LNST để đánh giá chất lượng lợi nhuận.", "FCF âm kéo dài cần được giải thích bằng chu kỳ đầu tư hoặc áp lực vận hành."],
    }


def _ratios_section(context: dict[str, Any]) -> dict[str, Any]:
    summary = context["analysis"].get("summary") or {}
    return {
        "title": "Chỉ số tài chính",
        "groups": {
            "profitability": [_ratio("Gross margin", summary.get("gross_margin_pct"), "%"), _ratio("Operating margin", summary.get("operating_margin_pct"), "%"), _ratio("Net margin", summary.get("net_margin_pct"), "%"), _ratio("ROE", summary.get("roe_pct"), "%"), _ratio("ROA", summary.get("roa_pct"), "%"), _ratio("ROIC", summary.get("roic_pct"), "%")],
            "liquidity": [_ratio("Current ratio", summary.get("current_ratio"), "x"), _ratio("Quick ratio", summary.get("quick_ratio"), "x"), _ratio("Cash ratio", summary.get("cash_ratio"), "x")],
            "leverage": [_ratio("Debt / Equity", summary.get("debt_to_equity"), "x"), _ratio("Net debt / EBITDA", summary.get("net_debt_to_ebitda"), "x"), _ratio("Interest coverage", summary.get("interest_coverage"), "x")],
            "cash_quality": [_ratio("OCF / Net income", summary.get("ocf_to_net_income"), "x"), _ratio("FCF margin", summary.get("fcf_margin_pct"), "%"), _ratio("Asset turnover", summary.get("asset_turnover"), "x")],
        },
        "dupont": summary.get("dupont"),
        "health_radar": context["analysis"].get("health_radar") or {},
    }


def _horizontal_analysis_section(context: dict[str, Any]) -> dict[str, Any]:
    periods = context["periods"]
    rows = [{"period": curr.get("period"), "metrics": [_statement_row("Doanh thu", "revenue", curr, prev), _statement_row("LNST", "net_income", curr, prev), _statement_row("Tổng tài sản", "total_assets", curr, prev), _statement_row("Nợ phải trả", "total_liabilities", curr, prev), _statement_row("CFO", "operating_cash_flow", curr, prev)]} for prev, curr in zip(periods, periods[1:])]
    flags = []
    for row in rows[-4:]:
        metrics = {item["key"]: item for item in row["metrics"]}
        rev_g, cfo_g = metrics.get("revenue", {}).get("change_pct"), metrics.get("operating_cash_flow", {}).get("change_pct")
        if rev_g is not None and cfo_g is not None and rev_g > 0 and cfo_g < 0:
            flags.append({"severity": "medium", "message": f"{row['period']}: Doanh thu tăng nhưng CFO giảm, cần kiểm tra chất lượng lợi nhuận."})
    return {"title": "Phân tích ngang", "basis": "So sánh thay đổi tuyệt đối và phần trăm giữa các kỳ liền kề.", "rows": rows[-8:], "flags": flags}


def _vertical_analysis_section(context: dict[str, Any]) -> dict[str, Any]:
    latest = context["latest"]
    inc_b, ast_b = latest.get("revenue"), latest.get("total_assets")
    return {
        "title": "Phân tích dọc",
        "basis": "Chuẩn hóa từng khoản mục theo doanh thu hoặc tổng tài sản.",
        "income_common_size": [_common_size("Doanh thu", latest.get("revenue"), inc_b), _common_size("Lợi nhuận gộp", latest.get("gross_profit"), inc_b), _common_size("Lợi nhuận HĐKD", latest.get("operating_profit"), inc_b), _common_size("LNST", latest.get("net_income"), inc_b), _common_size("CFO", latest.get("operating_cash_flow"), inc_b)],
        "balance_common_size": [_common_size("Tiền", latest.get("cash"), ast_b), _common_size("Phải thu", latest.get("receivables"), ast_b), _common_size("Hàng tồn kho", latest.get("inventory"), ast_b), _common_size("Tài sản cố định", latest.get("fixed_assets"), ast_b), _common_size("Nợ phải trả", latest.get("total_liabilities"), ast_b), _common_size("Vốn chủ sở hữu", latest.get("equity"), ast_b)],
    }


def _risk_alerts_section(context: dict[str, Any]) -> dict[str, Any]:
    analysis, balance = context["analysis"], context["balance"] or {}
    summary = analysis.get("summary") or {}
    return {
        "title": "Cảnh báo rủi ro",
        "flags": analysis.get("flags", []),
        "balance_sheet_red_flags": balance.get("red_flags", []),
        "risk_scores": {"altman_z": summary.get("altman_z"), "piotroski_f": summary.get("piotroski_f"), "cash_quality": (context["quality"].get("cash_flow_quality") or {}).get("latest", {})},
        "questions": ["Doanh thu tăng có đi kèm dòng tiền không?", "Biên lợi nhuận giảm do giá vốn, chi phí hay yếu tố một lần?", "Đòn bẩy có vượt sức chịu đựng dòng tiền không?", "Tồn kho/phải thu có tăng nhanh hơn doanh thu không?"],
    }


def _report_section(context: dict[str, Any]) -> dict[str, Any]:
    analysis = context["analysis"]
    summary = analysis.get("summary") or {}
    return {
        "title": "Báo cáo",
        "status": "draft",
        "sections": [
            {"id": "company_snapshot", "title": "Thông tin doanh nghiệp", "ready": True},
            {"id": "ai_summary", "title": "AI Financial Summary", "ready": True},
            {"id": "kpi", "title": "KPI tổng quan", "ready": True},
            {"id": "income_statement", "title": "Kết quả kinh doanh", "ready": True},
            {"id": "balance_sheet", "title": "Bảng cân đối kế toán", "ready": bool(context["balance"])},
            {"id": "cash_flow", "title": "Lưu chuyển tiền tệ", "ready": True},
            {"id": "risk_alerts", "title": "Cảnh báo rủi ro", "ready": True},
            {"id": "conclusion", "title": "Kết luận học tập", "ready": False},
        ],
        "suggested_conclusion": f"{analysis.get('ticker')} cần được đánh giá qua tăng trưởng doanh thu ({summary.get('revenue_growth_yoy_pct') or 'n/a'}% YoY), biên ròng ({summary.get('net_margin_pct') or 'n/a'}%) và chất lượng dòng tiền trước khi kết luận.",
        "disclaimer": "Nội dung phục vụ học tập và nghiên cứu, không phải khuyến nghị mua, bán hoặc nắm giữ.",
    }


def _build_section_payload(section: str, context: dict[str, Any]) -> dict[str, Any]:
    builders = {
        "overview": _overview_section,
        "income_statement": _income_statement_section,
        "balance_sheet": _balance_sheet_section,
        "cash_flow": _cash_flow_section,
        "ratios": _ratios_section,
        "horizontal_analysis": _horizontal_analysis_section,
        "vertical_analysis": _vertical_analysis_section,
        "risk_alerts": _risk_alerts_section,
        "report": _report_section,
    }
    payload = builders[section](context)
    analysis = context["analysis"]
    return {"section": section, "ticker": analysis["ticker"], "company_name": analysis.get("company_name"), "latest_period": analysis.get("latest_period"), "source": analysis.get("source"), **payload}

