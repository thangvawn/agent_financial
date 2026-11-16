from __future__ import annotations

import math
from typing import Literal

from pydantic import BaseModel, Field, field_validator

from risk_dashboard.schemas.financials import FinancialDataset


class StudentIncomeStatementNoteRequest(BaseModel):
    """Student note payload for BCTC income statement learning review."""

    student_id: str = Field(..., min_length=1, max_length=120)
    company_id: str = Field(..., min_length=1, max_length=40)
    period: str = Field(..., min_length=2, max_length=40)
    note_content: str = Field(..., min_length=1, max_length=4000)
    related_metrics: list[str] = Field(default_factory=list, max_length=20)


class PracticeLabRequest(BaseModel):
    """Input for the deterministic BCTC practice and comparison workflow."""

    tickers: list[str] = Field(default_factory=list, max_length=8)
    datasets: list[FinancialDataset] = Field(default_factory=list, max_length=8)
    period_mode: Literal["quarter", "year"] = "quarter"
    period: str | None = Field(default=None, min_length=2, max_length=32)
    limit: int = Field(default=12, ge=4, le=20)


class FinancialScenarioRequest(BaseModel):
    """Bounded assumptions for the workbook's deterministic what-if panel."""

    period: str | None = Field(default=None, min_length=2, max_length=32)
    revenue_growth_pct: float = Field(default=5.0, ge=-100, le=500)
    gross_margin_pct: float | None = Field(default=None, ge=0, le=100)
    tax_rate_pct: float = Field(default=20.0, ge=0, le=100)
    operating_expense_growth_pct: float = Field(default=3.0, ge=-100, le=500)

    @field_validator(
        "revenue_growth_pct",
        "gross_margin_pct",
        "tax_rate_pct",
        "operating_expense_growth_pct",
    )
    @classmethod
    def reject_non_finite(cls, value: float | None) -> float | None:
        if value is not None and not math.isfinite(value):
            raise ValueError("scenario assumptions must be finite")
        return value


class FinancialWorkbookSaveRequest(BaseModel):
    """Small, versioned workbook state persisted for a student's session."""

    expected_revision: int = Field(default=0, ge=0, le=1_000_000)
    active_tab: Literal["income", "balance", "cash_flow", "ratios", "model", "notes"] = "income"
    formula: str = Field(default="", max_length=500)
    assumptions: dict[str, float] = Field(default_factory=dict)
    notes: str = Field(default="", max_length=10_000)

    @field_validator("assumptions")
    @classmethod
    def validate_assumptions(cls, value: dict[str, float]) -> dict[str, float]:
        if len(value) > 20:
            raise ValueError("workbook assumptions must contain at most 20 fields")
        for key, number in value.items():
            if not isinstance(key, str) or len(key) > 64 or not math.isfinite(number):
                raise ValueError("workbook assumptions must contain finite named numbers")
        return value

