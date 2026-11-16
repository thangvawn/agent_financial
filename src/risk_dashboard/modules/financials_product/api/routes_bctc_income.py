from __future__ import annotations

import json
from datetime import datetime, timezone
from typing import Any
from uuid import uuid4

from fastapi import APIRouter, HTTPException

from risk_dashboard.modules.financials_product.application.income_helpers import (
    _education_disclaimer,
    _income_formulas,
    _income_learning_flow,
    _learning_questions,
    _line_item_explanations,
)
from risk_dashboard.modules.financials_product.application.income_statement_model import (
    _build_income_statement_model,
)
from risk_dashboard.modules.financials_product.application.section_statements import (
    _load_dataset_or_503,
)
from risk_dashboard.modules.financials_product.schemas.public_requests import (
    StudentIncomeStatementNoteRequest,
)
from risk_dashboard.platform.database import open_app_state_db

router = APIRouter(tags=["Financials"])


@router.get("/api/bctc/income-statement/overview", tags=["Financials"])
def bctc_income_statement_overview(
    company_id: str,
    period: str | None = None,
    period_type: str | None = None,
    compare_with: str = "same_period_last_year",
    unit: str = "ty_vnd",
    refresh: bool = False,
):
    dataset = _load_dataset_or_503(company_id, refresh=refresh)
    model = _build_income_statement_model(dataset, period=period, period_type=period_type, compare_with=compare_with, unit=unit)
    return {
        "company": model["company"],
        "period": model["current_period"].get("period"),
        "period_type": model["period_type"],
        "currency": model["current_period"].get("currency") or "VND",
        "unit": unit,
        "compare_with": compare_with,
        "kpis": model["kpis"],
        "data_quality": model["data_quality"],
        "disclaimer": _education_disclaimer(),
    }


@router.get("/api/bctc/income-statement/table", tags=["Financials"])
def bctc_income_statement_table(
    company_id: str,
    start_period: str | None = None,
    end_period: str | None = None,
    period_type: str | None = None,
    unit: str = "ty_vnd",
    refresh: bool = False,
):
    dataset = _load_dataset_or_503(company_id, refresh=refresh)
    model = _build_income_statement_model(dataset, start_period=start_period, end_period=end_period, period_type=period_type, unit=unit)
    return {
        "company": model["company"],
        "periods": [item["period"] for item in model["periods"]],
        "unit": unit,
        "columns": ["line_item", *[item["period"] for item in model["periods"]], "yoy", "qoq", "learning_comment"],
        "rows": model["table_rows"],
        "data_quality": model["data_quality"],
    }


@router.get("/api/bctc/income-statement/trends", tags=["Financials"])
def bctc_income_statement_trends(
    company_id: str,
    start_period: str | None = None,
    end_period: str | None = None,
    metrics: str | None = None,
    refresh: bool = False,
):
    dataset = _load_dataset_or_503(company_id, refresh=refresh)
    requested = [item.strip() for item in metrics.split(",") if item.strip()] if metrics else None
    model = _build_income_statement_model(dataset, start_period=start_period, end_period=end_period)
    points = model["trend_points"]
    if requested:
        allowed = {"period", "year", "quarter", *requested}
        points = [{k: v for k, v in pt.items() if k in allowed} for pt in points]
    return {"company": model["company"], "x_key": "period", "series": model["trend_series"], "points": points, "data_quality": model["data_quality"]}


@router.get("/api/bctc/income-statement/margins", tags=["Financials"])
def bctc_income_statement_margins(company_id: str, start_period: str | None = None, end_period: str | None = None, refresh: bool = False):
    dataset = _load_dataset_or_503(company_id, refresh=refresh)
    model = _build_income_statement_model(dataset, start_period=start_period, end_period=end_period)
    return {
        "company": model["company"],
        "x_key": "period",
        "series": model["margin_series"],
        "points": model["margin_points"],
        "formulas": [f for f in _income_formulas() if f["id"] in {"gross_margin", "operating_margin", "net_margin"}],
        "data_quality": model["data_quality"],
    }


@router.get("/api/bctc/income-statement/formulas", tags=["Financials"])
def bctc_income_statement_formulas():
    return {
        "formulas": _income_formulas(),
        "validation_rules": [
            "Nếu revenue bằng 0 hoặc null thì không tính margin và trả calculation_status = insufficient_data.",
            "Nếu kỳ so sánh không tồn tại thì không tính YoY/QoQ.",
            "Nếu gross_profit được tính từ revenue - cogs thì đánh dấu source = calculated.",
            "Không tự tạo số liệu thiếu.",
        ],
        "disclaimer": _education_disclaimer(),
    }


@router.get("/api/bctc/income-statement/explain-line-item", tags=["Financials"])
def bctc_income_statement_explain_line_item(line_item_key: str | None = None, item_key: str | None = None, student_level: str = "beginner"):
    key = line_item_key or item_key
    if not key:
        raise HTTPException(status_code=422, detail={"message": "line_item_key is required"})
    item = _line_item_explanations().get(key)
    if not item:
        raise HTTPException(status_code=404, detail={"message": f"Unknown line item: {key}"})
    return {"line_item_key": key, "student_level": student_level, **item, "learning_questions": _learning_questions(student_level=student_level, line_item_key=key)}


@router.get("/api/bctc/income-statement/insights", tags=["Financials"])
def bctc_income_statement_insights(company_id: str, period: str | None = None, compare_with: str = "same_period_last_year", refresh: bool = False):
    dataset = _load_dataset_or_503(company_id, refresh=refresh)
    model = _build_income_statement_model(dataset, period=period, compare_with=compare_with)
    return {"company": model["company"], "period": model["current_period"].get("period"), "compare_with": compare_with, "insights": model["insights"], "disclaimer": _education_disclaimer()}


@router.get("/api/bctc/income-statement/questions", tags=["Financials"])
def bctc_income_statement_questions(company_id: str, period: str | None = None, student_level: str = "beginner", refresh: bool = False):
    dataset = _load_dataset_or_503(company_id, refresh=refresh)
    model = _build_income_statement_model(dataset, period=period)
    return {"company": model["company"], "period": model["current_period"].get("period"), "student_level": student_level, "questions": _learning_questions(student_level=student_level), "learning_flow": _income_learning_flow()}


@router.post("/api/bctc/income-statement/student-notes", tags=["Financials"])
def bctc_income_statement_student_notes(req: StudentIncomeStatementNoteRequest):
    now = datetime.now(timezone.utc).isoformat()
    note_id = f"income-note-{uuid4().hex}"
    with open_app_state_db() as conn:
        conn.execute(
            "INSERT INTO student_income_statement_notes (note_id, student_id, company_id, financial_period, note_content, related_metrics_json, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
            (note_id, req.student_id, req.company_id.upper().strip(), req.period, req.note_content, json.dumps(req.related_metrics, ensure_ascii=False), now, now),
        )
        conn.commit()
    return {"ok": True, "note_id": note_id, "student_id": req.student_id, "company_id": req.company_id.upper().strip(), "period": req.period, "created_at": now}


@router.get("/api/bctc/income-statement/instructor-review", tags=["Financials"])
def bctc_income_statement_instructor_review(company_id: str, period: str | None = None, student_id: str | None = None):
    query = "SELECT note_id, student_id, company_id, financial_period, note_content, related_metrics_json, created_at, updated_at FROM student_income_statement_notes WHERE company_id = ?"
    params: list[Any] = [company_id.upper().strip()]
    if period:
        query += " AND financial_period = ?"
        params.append(period)
    if student_id:
        query += " AND student_id = ?"
        params.append(student_id)
    query += " ORDER BY updated_at DESC"
    with open_app_state_db() as conn:
        rows = conn.execute(query, params).fetchall()
    notes = [{"note_id": r["note_id"], "student_id": r["student_id"], "company_id": r["company_id"], "period": r["financial_period"], "note_content": r["note_content"], "related_metrics": json.loads(r["related_metrics_json"] or "[]"), "created_at": r["created_at"], "updated_at": r["updated_at"]} for r in rows]
    return {
        "company_id": company_id.upper().strip(),
        "period": period,
        "student_id": student_id,
        "note_count": len(notes),
        "notes": notes,
        "review_guidance": [
            "Kiểm tra sinh viên có nêu được bằng chứng từ doanh thu, giá vốn, biên lợi nhuận hay không.",
            "Ưu tiên phản hồi về công thức và lập luận, không chấm theo kết luận tốt/xấu tuyệt đối.",
            "Nhắc sinh viên tránh diễn giải thành khuyến nghị mua/bán cổ phiếu.",
        ],
    }

