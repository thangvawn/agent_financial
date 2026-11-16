from __future__ import annotations

from typing import Any

from risk_dashboard.modules.financials_product.application.income_helpers import (
    _formula_by_id,
    _growth_ratio,
    _growth_status,
    _line_learning_comment,
    _line_value,
    _same_period_last_year,
)


def _income_kpis(
    current: dict[str, Any],
    *,
    previous: dict[str, Any] | None,
    yoy_ref: dict[str, Any] | None,
    compare_ref: dict[str, Any] | None,
) -> list[dict[str, Any]]:
    return [
        _income_kpi("revenue", "Doanh thu thuần", current.get("revenue"), current=current, previous=previous, yoy_ref=yoy_ref, compare_ref=compare_ref),
        _income_kpi("gross_profit", "Lợi nhuận gộp", current.get("gross_profit"), current=current, previous=previous, yoy_ref=yoy_ref, compare_ref=compare_ref, formula_id="gross_profit", source=current.get("gross_profit_source") or "reported"),
        _income_kpi("ebit", "EBIT / Lợi nhuận hoạt động", current.get("ebit") or current.get("operating_profit"), current=current, previous=previous, yoy_ref=yoy_ref, compare_ref=compare_ref),
        _income_kpi("net_profit", "Lợi nhuận sau thuế", current.get("net_profit"), current=current, previous=previous, yoy_ref=yoy_ref, compare_ref=compare_ref),
        _margin_kpi("gross_margin", "Biên lợi nhuận gộp", current.get("gross_margin"), previous=previous),
        _margin_kpi("net_margin", "Biên lợi nhuận ròng", current.get("net_margin"), previous=previous),
    ]


def _income_kpi(
    key: str,
    label: str,
    value: Any,
    *,
    current: dict[str, Any],
    previous: dict[str, Any] | None,
    yoy_ref: dict[str, Any] | None,
    compare_ref: dict[str, Any] | None,
    formula_id: str | None = None,
    source: str = "reported",
) -> dict[str, Any]:
    yoy = _growth_ratio(value, (yoy_ref or {}).get(key))
    qoq = _growth_ratio(value, (previous or {}).get(key))
    compare_growth = _growth_ratio(value, (compare_ref or {}).get(key))
    return {
        "key": key,
        "label": label,
        "value": value,
        "yoy_growth": yoy,
        "qoq_growth": qoq,
        "compare_growth": compare_growth,
        "status": _growth_status(compare_growth),
        "source": source,
        "formula": _formula_by_id(formula_id) if formula_id else None,
        "calculation_status": "ok" if value is not None else "insufficient_data",
        "evidence": {
            "current_period": current.get("period"),
            "same_period_last_year": (yoy_ref or {}).get("period"),
            "previous_period": (previous or {}).get("period"),
            "current_value": value,
            "yoy_reference_value": (yoy_ref or {}).get(key),
            "previous_value": (previous or {}).get(key),
        },
    }


def _margin_kpi(
    key: str,
    label: str,
    calculation: dict[str, Any] | None,
    *,
    previous: dict[str, Any] | None,
) -> dict[str, Any]:
    value = (calculation or {}).get("value")
    previous_value = ((previous or {}).get(key) or {}).get("value")
    change_point = value - previous_value if value is not None and previous_value is not None else None
    return {
        "key": key,
        "label": label,
        "value": value,
        "change_point": change_point,
        "status": "warning" if change_point is not None and change_point < 0 else "positive" if change_point is not None else "insufficient_data",
        "formula": _formula_by_id(key),
        "calculation_status": (calculation or {}).get("calculation_status") or "insufficient_data",
        "message": (calculation or {}).get("message"),
        "evidence": {
            "inputs": (calculation or {}).get("inputs"),
            "previous_value": previous_value,
        },
    }


def _income_table_rows(periods: list[dict[str, Any]]) -> list[dict[str, Any]]:
    line_items = [
        ("revenue", "Doanh thu thuần"),
        ("cogs", "Giá vốn hàng bán"),
        ("gross_profit", "Lợi nhuận gộp"),
        ("operating_profit", "Lợi nhuận hoạt động"),
        ("ebit", "EBIT"),
        ("net_profit", "Lợi nhuận sau thuế"),
        ("gross_margin", "Biên lợi nhuận gộp"),
        ("operating_margin", "Biên lợi nhuận hoạt động"),
        ("net_margin", "Biên lợi nhuận ròng"),
    ]
    rows = []
    latest = periods[-1] if periods else {}
    previous = periods[-2] if len(periods) >= 2 else None
    yoy_ref = _same_period_last_year(periods, latest) if latest else None
    for key, label in line_items:
        values = []
        for item in periods:
            raw = item.get(key)
            values.append({"period": item.get("period"), "value": raw.get("value") if isinstance(raw, dict) else raw})
        current_value = values[-1]["value"] if values else None
        yoy = _growth_ratio(current_value, _line_value(yoy_ref, key))
        rows.append({
            "line_item_key": key,
            "line_item_name": label,
            "values": values,
            "yoy": yoy,
            "qoq": _growth_ratio(current_value, _line_value(previous, key)),
            "calculation_status": "ok" if current_value is not None else "insufficient_data",
            "learning_comment": _line_learning_comment(key, current_value, yoy=yoy),
        })
    return rows


def _income_trend_point(item: dict[str, Any]) -> dict[str, Any]:
    return {
        "period": item.get("period"),
        "year": item.get("year"),
        "quarter": item.get("quarter"),
        "revenue": item.get("revenue"),
        "cogs": item.get("cogs"),
        "gross_profit": item.get("gross_profit"),
        "operating_profit": item.get("operating_profit"),
        "ebit": item.get("ebit"),
        "net_profit": item.get("net_profit"),
    }


def _income_margin_point(item: dict[str, Any]) -> dict[str, Any]:
    return {
        "period": item.get("period"),
        "year": item.get("year"),
        "quarter": item.get("quarter"),
        "gross_margin": (item.get("gross_margin") or {}).get("value"),
        "operating_margin": (item.get("operating_margin") or {}).get("value"),
        "net_margin": (item.get("net_margin") or {}).get("value"),
        "gross_margin_status": (item.get("gross_margin") or {}).get("calculation_status"),
        "operating_margin_status": (item.get("operating_margin") or {}).get("calculation_status"),
        "net_margin_status": (item.get("net_margin") or {}).get("calculation_status"),
    }


def _income_data_quality(periods: list[dict[str, Any]]) -> dict[str, Any]:
    required = ("revenue", "cogs", "gross_profit", "net_profit")
    missing_by_period = []
    for item in periods:
        missing = [k for k in required if ((item.get(k) or {}).get("value") if isinstance(item.get(k), dict) else item.get(k)) is None]
        if missing:
            missing_by_period.append({"period": item.get("period"), "missing_fields": missing})
    return {
        "status": "ok" if not missing_by_period else "partial",
        "missing_by_period": missing_by_period,
        "notes": ["Backend không tự tạo số liệu thiếu; chỉ tính khoản mục khi đủ dữ liệu đầu vào."],
    }
