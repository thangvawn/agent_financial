from __future__ import annotations

from fastapi import APIRouter

from risk_dashboard.modules.financials_product.api.routes_analysis import (
    router as analysis_router,
)
from risk_dashboard.modules.financials_product.api.routes_bctc_income import (
    router as bctc_income_router,
)
from risk_dashboard.modules.financials_product.api.routes_sections import (
    router as sections_router,
)
from risk_dashboard.modules.financials_product.api.routes_uploads import (
    router as uploads_router,
)
from risk_dashboard.modules.financials_product.application.income_helpers import (
    _calculated_ratio,
    _education_disclaimer,
    _formula_by_id,
    _income_formulas,
    _income_learning_flow,
    _learning_questions,
    _line_item_explanations,
)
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
from risk_dashboard.modules.financials_product.application.upload_parser import (
    MAX_FINANCIAL_UPLOAD_BYTES,
)
from risk_dashboard.modules.financials_product.application.upload_session import (
    _BCTC_ANON_COOKIE,
    _sign_bctc_anon_id,
    _verify_bctc_anon_cookie,
    resolve_bctc_upload_principal,
)
from risk_dashboard.modules.financials_product.schemas.public_requests import (
    FinancialScenarioRequest,
    FinancialWorkbookSaveRequest,
    PracticeLabRequest,
    StudentIncomeStatementNoteRequest,
)

router = APIRouter(tags=["Financials"])
router.include_router(analysis_router)
router.include_router(sections_router)
router.include_router(uploads_router)
router.include_router(bctc_income_router)

__all__ = [
    "FinancialScenarioRequest",
    "FinancialWorkbookSaveRequest",
    "MAX_FINANCIAL_UPLOAD_BYTES",
    "PracticeLabRequest",
    "SECTION_ALIASES",
    "SECTION_ORDER",
    "StudentIncomeStatementNoteRequest",
    "_BCTC_ANON_COOKIE",
    "_build_financial_context",
    "_build_income_statement_model",
    "_build_section_payload",
    "_calculated_ratio",
    "_education_disclaimer",
    "_formula_by_id",
    "_income_formulas",
    "_income_learning_flow",
    "_learning_questions",
    "_line_item_explanations",
    "_load_dataset_or_503",
    "_sign_bctc_anon_id",
    "_verify_bctc_anon_cookie",
    "resolve_bctc_upload_principal",
    "router",
]
