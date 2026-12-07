from __future__ import annotations

import json
import sys
from datetime import datetime, timezone
from typing import Any

from fastapi import APIRouter, Depends, Header, HTTPException, Path

_TICKER_PATH = Path(pattern=r"^[A-Za-z0-9]{1,10}$")

from risk_dashboard.data.financials import FinancialDataError, get_financial_dataset, publication_index
from risk_dashboard.engines.quant.financial_analysis import analyze_financial_dataset
from risk_dashboard.modules.auth.schemas.principal import AuthPrincipal
from risk_dashboard.modules.financials_product.application import (
    build_company_financial_workspace,
    build_financial_scenario,
    build_practice_lab,
)
from risk_dashboard.modules.financials_product.application.section_statements import (
    _load_dataset_or_503,
)
from risk_dashboard.modules.financials_product.application.upload_session import (
    _read_saved_workbook,
    _workbook_key,
    _workbook_owner,
    resolve_bctc_upload_principal,
)
from risk_dashboard.modules.financials_product.schemas.public_requests import (
    FinancialScenarioRequest,
    FinancialWorkbookSaveRequest,
    PracticeLabRequest,
)
from risk_dashboard.platform.database import open_app_state_db
from risk_dashboard.schemas.financials import FinancialDataset

router = APIRouter(tags=["Financials"])


@router.get("/financials/publications", tags=["Financials"])
def financial_publication_calendar() -> dict:
    rows = list(publication_index().values())
    return {"count": len(rows), "items": rows}


@router.get("/financials/status", tags=["Financials"])
def financials_status() -> dict[str, object]:
    return {
        "provider": "vnstock-live",
        "python_version": f"{sys.version_info.major}.{sys.version_info.minor}",
        "notes": [
            "Provider BCTC mặc định hiện dùng vnstock 3.x với luồng live fetch.",
            "Môi trường đã nâng lên Python 3.10+ để tương thích provider mới.",
            "Có thể import cache JSON chuẩn hóa nếu provider live thất bại.",
        ],
    }


@router.post("/financials/practice-lab", tags=["Financials"])
def financial_practice_lab(req: PracticeLabRequest) -> dict[str, Any]:
    """Run the raw-data → ratios → insights → peer-ranking practice flow."""
    datasets: list[FinancialDataset] = []
    for dataset in req.datasets:
        if dataset.ticker not in {item.ticker for item in datasets} and len(datasets) < 8:
            datasets.append(dataset)
    errors: list[dict[str, str]] = []
    seen = {dataset.ticker for dataset in datasets}
    for raw_ticker in req.tickers:
        if len(datasets) >= 8:
            break
        ticker = raw_ticker.strip().upper()
        if not ticker or ticker in seen:
            continue
        try:
            dataset = get_financial_dataset(ticker, refresh=False)
        except FinancialDataError as exc:
            errors.append({
                "ticker": ticker,
                "message": exc.message,
                "hint": exc.hint or (exc.notes[0] if exc.notes else "Nguồn dữ liệu chưa sẵn sàng."),
            })
            continue
        datasets.append(dataset)
        seen.add(dataset.ticker)

    if not datasets:
        raise HTTPException(
            status_code=422,
            detail={"message": "Cần ít nhất một dataset hoặc mã cổ phiếu hợp lệ để chạy phòng thực hành.", "errors": errors},
        )
    try:
        result = build_practice_lab(datasets, period_mode=req.period_mode, period=req.period, limit=req.limit)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    result["errors"] = errors
    return result


@router.post("/financials/{ticker}/scenario", tags=["Financials"])
def financial_scenario(ticker: str, req: FinancialScenarioRequest) -> dict[str, Any]:
    """Run the bounded What-if projection used by the BCTC Lab workbook."""
    dataset = _load_dataset_or_503(ticker, refresh=False)
    try:
        return build_financial_scenario(
            dataset,
            period=req.period,
            revenue_growth_pct=req.revenue_growth_pct,
            gross_margin_pct=req.gross_margin_pct,
            tax_rate_pct=req.tax_rate_pct,
            operating_expense_growth_pct=req.operating_expense_growth_pct,
        )
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc


@router.get("/financials/{ticker}/model", tags=["Financials"])
def get_financial_workbook_model(
    ticker: str,
    session_id: str | None = Header(default=None, alias="X-Session-ID"),
    principal: AuthPrincipal = Depends(resolve_bctc_upload_principal),
) -> dict[str, Any]:
    """Load a student's BCTC workbook state from the shared app database."""
    owner = _workbook_owner(principal, session_id)
    saved = _read_saved_workbook(_workbook_key(ticker, owner))
    return {"ok": True, "model": saved}


@router.post("/financials/{ticker}/model", tags=["Financials"])
def save_financial_workbook_model(
    ticker: str,
    req: FinancialWorkbookSaveRequest,
    session_id: str | None = Header(default=None, alias="X-Session-ID"),
    principal: AuthPrincipal = Depends(resolve_bctc_upload_principal),
) -> dict[str, Any]:
    """Persist workbook inputs with an atomic optimistic revision guard."""
    owner = _workbook_owner(principal, session_id)
    key = _workbook_key(ticker, owner)
    with open_app_state_db() as conn:
        conn.execute("BEGIN IMMEDIATE")
        row = conn.execute("SELECT value FROM app_kv WHERE key = ?", (key,)).fetchone()
        current: dict[str, Any] | None = None
        if row is not None:
            try:
                parsed = json.loads(row["value"])
                if isinstance(parsed, dict):
                    current = parsed
            except (TypeError, json.JSONDecodeError) as exc:
                raise HTTPException(status_code=500, detail="Dữ liệu workbook đã lưu không hợp lệ.") from exc
        current_revision = int((current or {}).get("revision", 0))
        if req.expected_revision != current_revision:
            raise HTTPException(
                status_code=409,
                detail={"message": "Workbook đã được cập nhật ở phiên khác.", "current_revision": current_revision},
            )
        saved = {
            **req.model_dump(mode="json"),
            "schema_version": "1.0",
            "ticker": ticker.upper().strip(),
            "owner": owner,
            "revision": current_revision + 1,
            "updated_at": datetime.now(timezone.utc).isoformat(),
        }
        conn.execute(
            "INSERT INTO app_kv(key, value) VALUES(?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
            (key, json.dumps(saved, ensure_ascii=False, separators=(",", ":"))),
        )
    return {"ok": True, "model": saved}


@router.get("/financials/{ticker}/analysis", tags=["Financials"])
def financial_analysis(ticker: str = _TICKER_PATH, refresh: bool = False):
    try:
        dataset = get_financial_dataset(ticker, refresh=refresh)
    except FinancialDataError as exc:
        raise HTTPException(
            status_code=503,
            detail={"message": exc.message, "error": exc.notes[0] if exc.notes else None, "hint": exc.hint, "notes": exc.notes},
        ) from exc
    return analyze_financial_dataset(dataset).model_dump(mode="json")


@router.get("/financials/{ticker}/company-workspace", tags=["Financials"])
def company_financial_workspace(
    ticker: str = _TICKER_PATH,
    refresh: bool = False,
    period_mode: str = "quarter",
    limit: int = 12,
):
    """Single contract consumed by the BCTC company-analysis product surface."""
    dataset = _load_dataset_or_503(ticker, refresh=refresh)
    peer_payload: dict[str, Any] | None = None
    try:
        from risk_dashboard.engines.quant.peer_compare import compare_peers

        peer_payload = compare_peers(dataset.ticker).to_dict()
    except Exception:
        peer_payload = None
    try:
        workspace = build_company_financial_workspace(dataset, period_mode=period_mode, limit=limit, peers=peer_payload)
        workspace["data_provenance"]["calendar"] = publication_index().get(dataset.ticker, {})
        return workspace
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc

