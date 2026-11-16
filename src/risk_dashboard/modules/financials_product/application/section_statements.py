from __future__ import annotations

from collections.abc import Iterable
from typing import Any

from fastapi import HTTPException

from risk_dashboard.data.financials import FinancialDataError, get_financial_dataset
from risk_dashboard.engines.quant.balance_sheet_strength import (
    BalanceSheetDataError,
    build_balance_sheet_strength,
)
from risk_dashboard.engines.quant.financial_analysis import analyze_financial_dataset
from risk_dashboard.engines.quant.financial_quality_charts import build_financial_quality_charts
from risk_dashboard.schemas.financials import FinancialDataset

SECTION_ALIASES: dict[str, str] = {
    "overview": "overview",
    "tong-quan": "overview",
    "income": "income_statement",
    "income-statement": "income_statement",
    "ket-qua-kinh-doanh": "income_statement",
    "balance": "balance_sheet",
    "balance-sheet": "balance_sheet",
    "bang-can-doi-ke-toan": "balance_sheet",
    "cash-flow": "cash_flow",
    "cashflow": "cash_flow",
    "luu-chuyen-tien-te": "cash_flow",
    "ratios": "ratios",
    "financial-ratios": "ratios",
    "chi-so-tai-chinh": "ratios",
    "horizontal": "horizontal_analysis",
    "horizontal-analysis": "horizontal_analysis",
    "phan-tich-ngang": "horizontal_analysis",
    "vertical": "vertical_analysis",
    "vertical-analysis": "vertical_analysis",
    "phan-tich-doc": "vertical_analysis",
    "risk": "risk_alerts",
    "risk-alerts": "risk_alerts",
    "canh-bao-rui-ro": "risk_alerts",
    "report": "report",
    "bao-cao": "report",
}

SECTION_ORDER: list[str] = [
    "overview",
    "income_statement",
    "balance_sheet",
    "cash_flow",
    "ratios",
    "horizontal_analysis",
    "vertical_analysis",
    "risk_alerts",
    "report",
]


def _load_dataset_or_503(ticker: str, *, refresh: bool = False) -> FinancialDataset:
    try:
        max_age = 86400 if refresh else 0
        return get_financial_dataset(ticker, refresh=refresh, max_cache_age_seconds=max_age)
    except FinancialDataError as exc:
        raise HTTPException(
            status_code=503,
            detail={
                "message": exc.message,
                "error": exc.notes[0] if exc.notes else None,
                "hint": exc.hint,
                "notes": exc.notes,
            },
        ) from exc


def _change(current: Any, previous: Any) -> float | None:
    if current is None or previous is None:
        return None
    return float(current) - float(previous)


def _growth_pct(current: Any, previous: Any) -> float | None:
    if current is None or previous in (None, 0):
        return None
    return ((float(current) - float(previous)) / abs(float(previous))) * 100


def _safe_pct(value: Any, base: Any) -> float | None:
    if value is None or base in (None, 0):
        return None
    return (float(value) / abs(float(base))) * 100


def _statement_row(label: str, key: str, current: dict[str, Any], previous: dict[str, Any]) -> dict[str, Any]:
    current_value = current.get(key)
    previous_value = previous.get(key)
    return {
        "label": label,
        "key": key,
        "period": current.get("period"),
        "value": current_value,
        "previous_value": previous_value,
        "change": _change(current_value, previous_value),
        "change_pct": _growth_pct(current_value, previous_value),
    }


def _pick_period_fields(periods: list[dict[str, Any]], fields: Iterable[str]) -> list[dict[str, Any]]:
    selected = []
    for item in periods:
        row = {field: item.get(field) for field in fields}
        row["net_margin_pct"] = _safe_pct(item.get("net_income"), item.get("revenue"))
        selected.append(row)
    return selected[-12:]


def _build_financial_context(dataset: FinancialDataset) -> dict[str, Any]:
    analysis = analyze_financial_dataset(dataset).model_dump(mode="json")
    quality = build_financial_quality_charts(dataset).model_dump(mode="json")
    balance: dict[str, Any] | None = None
    try:
        balance = build_balance_sheet_strength(dataset).model_dump(mode="json")
    except BalanceSheetDataError:
        balance = None
    periods = [p.model_dump(mode="json") for p in dataset.periods]
    sorted_periods = sorted(periods, key=lambda item: (item.get("year") or 0, item.get("quarter") or 0, str(item.get("period") or "")))
    return {
        "analysis": analysis,
        "quality": quality,
        "balance": balance,
        "periods": sorted_periods,
        "latest": sorted_periods[-1] if sorted_periods else {},
        "previous": sorted_periods[-2] if len(sorted_periods) >= 2 else {},
    }

