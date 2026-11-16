from __future__ import annotations

import hmac
import os

from fastapi import APIRouter, Depends, Header, HTTPException

from risk_dashboard.data.financials import (
    FinancialDataError,
    get_financial_dataset,
    import_financial_dataset,
)
from risk_dashboard.engines.quant.balance_sheet_strength import (
    BalanceSheetDataError,
    build_balance_sheet_strength,
)
from risk_dashboard.engines.quant.financial_analysis import analyze_financial_dataset
from risk_dashboard.engines.quant.financial_quality_charts import build_financial_quality_charts
from risk_dashboard.modules.financials_product.application.income_helpers import _generic_statement_rows
from risk_dashboard.modules.financials_product.application.income_statement_model import (
    _build_income_statement_model,
)
from risk_dashboard.modules.financials_product.application.section_analysis import (
    _build_section_payload,
)
from risk_dashboard.modules.financials_product.application.section_statements import (
    SECTION_ALIASES,
    SECTION_ORDER,
    _build_financial_context,
    _load_dataset_or_503,
)
from risk_dashboard.schemas.financials import FinancialImportRequest

router = APIRouter(tags=["Financials"])


@router.get("/financials/{ticker}/cockpit", tags=["Financials"])
def financial_cockpit(ticker: str, refresh: bool = False, period_type: str = "quarter"):
    dataset = _load_dataset_or_503(ticker, refresh=refresh)
    model = _build_income_statement_model(dataset, period_type=period_type)
    data_quality = {**model["data_quality"], "missing_by_group": {}}
    insights = model.get("insights", [])
    bullets = [insight.get("message", "") for insight in insights]
    risk_flags = [
        {
            "id": insight.get("rule_id", ""),
            "title": insight.get("message", ""),
            "severity": insight.get("severity", "warning"),
            "description": insight.get("message", ""),
        }
        for insight in insights
        if insight.get("severity") in ("warning", "risk")
    ]
    all_periods = [p.model_dump(mode="json") for p in dataset.periods]
    all_periods.sort(key=lambda item: (item.get("year") or 0, item.get("quarter") or 0, str(item.get("period") or "")))
    return {
        "ticker": ticker.upper(),
        "company": {
            "name": dataset.company_name or f"CTCP {ticker}",
            "ticker": ticker.upper(),
            "latest_period": model["current_period"].get("period"),
            "exchange": dataset.exchange,
            "industry": dataset.industry,
        },
        "headline_kpis": model["kpis"],
        "data_quality": data_quality,
        "narrative": {"summary": "Phân tích nhanh bối cảnh tài chính của doanh nghiệp.", "bullets": bullets},
        "charts": {"revenue_income_trend": {"points": model["trend_points"]}},
        "periods": all_periods,
        "statement_tables": {
            "income": {"rows": model["table_rows"]},
            "balance": {"rows": _generic_statement_rows(all_periods, [
                ("total_assets", "Tổng tài sản"), ("current_assets", "Tài sản ngắn hạn"),
                ("cash", "Tiền và tương đương tiền"), ("receivables", "Các khoản phải thu"),
                ("inventory", "Hàng tồn kho"), ("fixed_assets", "Tài sản cố định"),
                ("total_liabilities", "Tổng nợ phải trả"), ("debt", "Tổng nợ vay"),
                ("equity", "Vốn chủ sở hữu"), ("retained_earnings", "Lợi nhuận sau thuế chưa phân phối"),
            ])},
            "cash_flow": {"rows": _generic_statement_rows(all_periods, [
                ("operating_cash_flow", "Lưu chuyển tiền từ HĐKD"),
                ("investing_cash_flow", "Lưu chuyển tiền từ HĐĐT"),
                ("financing_cash_flow", "Lưu chuyển tiền từ HĐTC"),
                ("capex", "Chi đầu tư tài sản cố định"),
            ])},
        },
        "risk_flags": risk_flags,
        "source_evidence": [],
    }


@router.get("/financials/{ticker}/sections", tags=["Financials"])
def financial_analysis_sections(ticker: str, refresh: bool = False):
    dataset = _load_dataset_or_503(ticker, refresh=refresh)
    context = _build_financial_context(dataset)
    return {
        "ticker": context["analysis"]["ticker"],
        "source": context["analysis"]["source"],
        "latest_period": context["analysis"].get("latest_period"),
        "sections": [_build_section_payload(section, context) for section in SECTION_ORDER],
    }


@router.get("/financials/{ticker}/sections/{section}", tags=["Financials"])
def financial_analysis_section(ticker: str, section: str, refresh: bool = False):
    resolved = SECTION_ALIASES.get(section.strip().lower())
    if not resolved:
        raise HTTPException(
            status_code=404,
            detail={"message": f"Unknown financial section: {section}", "available_sections": SECTION_ORDER},
        )
    dataset = _load_dataset_or_503(ticker, refresh=refresh)
    return _build_section_payload(resolved, _build_financial_context(dataset))


@router.get("/financials/{ticker}/quality-charts", tags=["Financials"])
def financial_quality_charts(ticker: str, refresh: bool = False):
    try:
        dataset = get_financial_dataset(ticker, refresh=refresh)
    except FinancialDataError as exc:
        raise HTTPException(
            status_code=503,
            detail={"message": exc.message, "error": exc.notes[0] if exc.notes else None, "hint": exc.hint, "notes": exc.notes},
        ) from exc
    return build_financial_quality_charts(dataset).model_dump(mode="json")


@router.get("/financials/{ticker}/balance-sheet-strength", tags=["Financials"])
def financial_balance_sheet_strength(ticker: str, period: str | None = None, refresh: bool = False):
    try:
        dataset = get_financial_dataset(ticker, refresh=refresh)
        return build_balance_sheet_strength(dataset, period=period).model_dump(mode="json")
    except FinancialDataError as exc:
        raise HTTPException(
            status_code=503,
            detail={"message": exc.message, "error": exc.notes[0] if exc.notes else None, "hint": exc.hint, "notes": exc.notes},
        ) from exc
    except BalanceSheetDataError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc


@router.get("/financials/{ticker}/peers", tags=["Financials"])
def financial_peer_compare(ticker: str, peers: str | None = None):
    from risk_dashboard.engines.quant.peer_compare import compare_peers

    peer_list = [p.strip().upper() for p in peers.split(",") if p.strip()] if peers else None
    return compare_peers(ticker, peer_tickers=peer_list).to_dict()


@router.get("/financials/cached-tickers", tags=["Financials"])
def list_cached_financial_tickers():
    from risk_dashboard.engines.quant.peer_compare import list_cached_tickers

    tickers = list_cached_tickers()
    return {"tickers": tickers, "count": len(tickers)}


def _verify_financial_import_admin(
    x_admin_system_key: str | None = Header(default=None, alias="X-Admin-System-Key"),
    x_api_key: str | None = Header(default=None, alias="X-API-Key"),
) -> bool:
    expected = os.getenv("ADMIN_SYSTEM_KEY", "").strip() or os.getenv("API_SECRET_KEY", "").strip()
    if not expected:
        raise HTTPException(
            status_code=503,
            detail="Financial import admin API chưa bật: đặt ADMIN_SYSTEM_KEY hoặc API_SECRET_KEY trong .env.",
        )
    supplied = (x_admin_system_key or x_api_key or "").strip()
    if not supplied or not hmac.compare_digest(supplied, expected):
        raise HTTPException(status_code=401, detail="Thiếu hoặc sai khóa quản trị import BCTC.")
    return True


@router.post("/financials/import", tags=["Financials"])
def financial_import(req: FinancialImportRequest, _: bool = Depends(_verify_financial_import_admin)):
    import_financial_dataset(req.dataset)
    analysis = analyze_financial_dataset(req.dataset)
    return {
        "ok": True,
        "ticker": req.dataset.ticker,
        "periods": len(req.dataset.periods),
        "analysis": analysis.model_dump(mode="json"),
    }

