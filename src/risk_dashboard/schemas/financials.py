from __future__ import annotations

import math
from datetime import datetime, timezone
from typing import Any

import re

from pydantic import BaseModel, Field, field_validator, model_validator


_PERIOD_AMOUNT_FIELDS = (
    "revenue", "gross_profit", "operating_profit", "ebit", "ebitda", "net_income",
    "total_assets", "total_liabilities", "equity", "cash", "short_term_investments",
    "debt", "short_term_debt", "long_term_debt", "current_assets", "current_liabilities",
    "non_current_liabilities", "inventory", "receivables", "fixed_assets",
    "investment_properties", "long_term_investments", "other_assets", "accounts_payable",
    "retained_earnings", "minority_interest", "operating_cash_flow", "investing_cash_flow",
    "financing_cash_flow", "capex",
)


class FinancialPeriodData(BaseModel):
    period: str = Field(..., min_length=2)
    year: int | None = None
    quarter: int | None = None
    currency: str = "VND"
    revenue: float | None = None
    gross_profit: float | None = None
    operating_profit: float | None = None
    ebit: float | None = None
    ebitda: float | None = None
    net_income: float | None = None
    total_assets: float | None = None
    total_liabilities: float | None = None
    equity: float | None = None
    cash: float | None = None
    short_term_investments: float | None = None
    debt: float | None = None
    short_term_debt: float | None = None
    long_term_debt: float | None = None
    current_assets: float | None = None
    current_liabilities: float | None = None
    non_current_liabilities: float | None = None
    inventory: float | None = None
    receivables: float | None = None
    fixed_assets: float | None = None
    investment_properties: float | None = None
    long_term_investments: float | None = None
    other_assets: float | None = None
    accounts_payable: float | None = None
    retained_earnings: float | None = None
    minority_interest: float | None = None
    operating_cash_flow: float | None = None
    investing_cash_flow: float | None = None
    financing_cash_flow: float | None = None
    capex: float | None = None

    @field_validator(*_PERIOD_AMOUNT_FIELDS)
    @classmethod
    def reject_non_finite_amounts(cls, value: float | None) -> float | None:
        if value is not None and not math.isfinite(value):
            raise ValueError("financial amounts must be finite")
        return value

    @field_validator("quarter")
    @classmethod
    def validate_quarter(cls, value: int | None) -> int | None:
        if value is not None and value not in {1, 2, 3, 4}:
            raise ValueError("quarter must be between 1 and 4")
        return value


def normalize_financial_period(value: Any) -> tuple[str, int | None, int | None]:
    raw = str(value or "").strip()

    match = re.search(r"Q([1-4])[-/\s]?(\d{4})", raw, re.IGNORECASE)
    if match:
        quarter = int(match.group(1))
        year = int(match.group(2))
        return f"{year}-Q{quarter}", year, quarter

    match = re.search(r"(\d{4})[-/\s]?Q([1-4])", raw, re.IGNORECASE)
    if match:
        year = int(match.group(1))
        quarter = int(match.group(2))
        return f"{year}-Q{quarter}", year, quarter

    year_match = re.search(r"(20\d{2})", raw)
    if year_match:
        year = int(year_match.group(1))
        quarter_match = re.search(r"quý\s*([1-4])", raw, re.IGNORECASE)
        quarter = int(quarter_match.group(1)) if quarter_match else None
        period = f"{year}-Q{quarter}" if quarter else str(year)
        return period, year, quarter

    return raw or "unknown", None, None


def is_net_sales_label(label: Any) -> bool:
    text = re.sub(r"\s*\((đồng|vnd)\)\s*$", "", str(label or "").strip().casefold())
    return text in {
        "net sales", "net revenue", "doanh thu thuần",
        "doanh thu thuần về bán hàng và cung cấp dịch vụ",
        "doanh thu thuần về hoạt động kinh doanh",
    }


class FinancialDataset(BaseModel):
    ticker: str = Field(..., min_length=1)
    source: str
    fetched_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    company_name: str | None = None
    exchange: str | None = None
    industry: str | None = None
    provider_notes: list[str] = Field(default_factory=list)
    publication_dates: dict[str, str] = Field(default_factory=dict)
    period_sources: dict[str, str] = Field(default_factory=dict)
    period_fetched_at: dict[str, datetime] = Field(default_factory=dict)
    periods: list[FinancialPeriodData] = Field(default_factory=list)
    raw_statements: dict[str, dict[str, Any]] = Field(default_factory=dict)

    @model_validator(mode="after")
    def reconcile_reported_net_sales(self):
        """Older DB and JSON caches kept the first sales row, before deductions."""
        periods = {normalize_financial_period(period.period)[0]: period for period in self.periods}
        for row in self.raw_statements.get("income", {}).get("rows") or []:
            if not isinstance(row, dict) or not (
                row.get("key") == "isa3" or is_net_sales_label(row.get("label"))
                or is_net_sales_label(row.get("label_en"))
            ):
                continue
            for cell in row.get("values") or []:
                if not isinstance(cell, dict):
                    continue
                period = periods.get(normalize_financial_period(cell.get("period"))[0])
                value = cell.get("value")
                if period is not None and (value is None or isinstance(value, (int, float)) and math.isfinite(value)):
                    period.revenue = value
        # The direct gateway reports statement cells in VND. Match the provider
        # line code within its statement so a subtotal cannot replace the total.
        if self.source == "direct-gateway":
            for section, code, field in (
                ("balance", "bsa53", "total_assets"),
                ("cash_flow", "cfa18", "operating_cash_flow"),
            ):
                for row in self.raw_statements.get(section, {}).get("rows") or []:
                    if not isinstance(row, dict) or row.get("key") != code:
                        continue
                    for cell in row.get("values") or []:
                        if not isinstance(cell, dict):
                            continue
                        period = periods.get(normalize_financial_period(cell.get("period"))[0])
                        value = cell.get("value")
                        if period is not None and period.currency == "VND" and (
                            value is None or type(value) in (int, float) and math.isfinite(value)
                        ):
                            setattr(period, field, value)
        return self

    @field_validator("ticker")
    @classmethod
    def normalize_ticker(cls, value: str) -> str:
        normalized = value.upper().strip()
        if not re.fullmatch(r"[A-Z0-9][A-Z0-9._-]{0,19}", normalized):
            raise ValueError("ticker must contain only letters, numbers, dot, underscore or hyphen")
        return normalized


class FinancialFlag(BaseModel):
    level: str
    title: str
    detail: str


class DuPontBreakdown(BaseModel):
    net_margin: float | None = None
    asset_turnover: float | None = None
    equity_multiplier: float | None = None
    roe_decomposed: float | None = None


class AltmanZScore(BaseModel):
    score: float | None = None
    zone: str | None = None  # "safe", "grey", "distress"
    components: dict[str, float | None] = Field(default_factory=dict)


class PiotroskiFScore(BaseModel):
    score: int | None = None  # 0-9
    details: dict[str, bool] = Field(default_factory=dict)


class FinancialMetricSnapshot(BaseModel):
    revenue: float | None = None
    revenue_growth_yoy_pct: float | None = None
    net_income: float | None = None
    net_income_growth_yoy_pct: float | None = None
    gross_margin_pct: float | None = None
    operating_margin_pct: float | None = None
    ebitda_margin_pct: float | None = None
    net_margin_pct: float | None = None
    roe_pct: float | None = None
    roa_pct: float | None = None
    roic_pct: float | None = None
    debt_to_equity: float | None = None
    net_debt_to_ebitda: float | None = None
    interest_coverage: float | None = None
    current_ratio: float | None = None
    quick_ratio: float | None = None
    cash_ratio: float | None = None
    ocf_to_net_income: float | None = None
    free_cash_flow: float | None = None
    fcf_margin_pct: float | None = None
    asset_turnover: float | None = None
    inventory_days: float | None = None
    receivable_days: float | None = None
    revenue_ttm: float | None = None
    net_income_ttm: float | None = None
    ocf_ttm: float | None = None
    dupont: DuPontBreakdown | None = None
    altman_z: AltmanZScore | None = None
    piotroski_f: PiotroskiFScore | None = None


class FinancialTrendPoint(BaseModel):
    period: str
    revenue: float | None = None
    net_income: float | None = None
    operating_cash_flow: float | None = None
    free_cash_flow: float | None = None
    gross_margin_pct: float | None = None
    operating_margin_pct: float | None = None
    net_margin_pct: float | None = None
    roe_pct: float | None = None
    debt_to_equity: float | None = None
    current_ratio: float | None = None


class FinancialChartFlag(BaseModel):
    severity: str
    code: str
    metric: str | None = None
    message: str


class MarginChartPoint(BaseModel):
    period: str
    year: int | None = None
    quarter: int | None = None
    revenue: float | None = None
    gross_profit: float | None = None
    operating_profit: float | None = None
    ebit: float | None = None
    net_income: float | None = None
    gross_margin_pct: float | None = None
    operating_margin_pct: float | None = None
    ebit_margin_pct: float | None = None
    net_margin_pct: float | None = None
    gross_margin_yoy_pp: float | None = None
    operating_margin_yoy_pp: float | None = None
    ebit_margin_yoy_pp: float | None = None
    net_margin_yoy_pp: float | None = None
    gross_margin_qoq_pp: float | None = None
    operating_margin_qoq_pp: float | None = None
    ebit_margin_qoq_pp: float | None = None
    net_margin_qoq_pp: float | None = None


class LatestMarginValues(BaseModel):
    gross_margin_pct: float | None = None
    operating_margin_pct: float | None = None
    ebit_margin_pct: float | None = None
    net_margin_pct: float | None = None
    net_margin_yoy_pp: float | None = None
    net_margin_qoq_pp: float | None = None


class MarginChartResponse(BaseModel):
    formulas: dict[str, str]
    points: list[MarginChartPoint] = Field(default_factory=list)
    latest: LatestMarginValues = Field(default_factory=LatestMarginValues)
    interpretation: str
    flags: list[FinancialChartFlag] = Field(default_factory=list)
    missing_fields: list[str] = Field(default_factory=list)


class CashFlowChartPoint(BaseModel):
    period: str
    year: int | None = None
    quarter: int | None = None
    revenue: float | None = None
    net_income: float | None = None
    cfo: float | None = None
    cfi: float | None = None
    cff: float | None = None
    capex: float | None = None
    fcf: float | None = None
    cfo_to_net_income: float | None = None
    cfo_margin_pct: float | None = None
    fcf_margin_pct: float | None = None
    receivables: float | None = None
    inventory: float | None = None
    revenue_yoy_pct: float | None = None
    receivables_yoy_pct: float | None = None
    inventory_yoy_pct: float | None = None


class CashFlowLatestMetrics(BaseModel):
    cfo: float | None = None
    cfi: float | None = None
    cff: float | None = None
    fcf: float | None = None
    cfo_to_net_income: float | None = None
    cfo_margin_pct: float | None = None
    fcf_margin_pct: float | None = None
    quality_score: float
    quality_label: str


class CashFlowChartResponse(BaseModel):
    formulas: dict[str, str]
    points: list[CashFlowChartPoint] = Field(default_factory=list)
    latest: CashFlowLatestMetrics
    interpretation: str
    flags: list[FinancialChartFlag] = Field(default_factory=list)
    missing_fields: list[str] = Field(default_factory=list)


class FinancialQualityChartsResponse(BaseModel):
    ticker: str
    source: str
    latest_period: str | None = None
    margin_analysis: MarginChartResponse
    cash_flow_quality: CashFlowChartResponse


class BalanceSheetCompositionItem(BaseModel):
    key: str
    label: str
    value: float
    percentage: float
    color_token: str
    display_order: int


class BalanceSheetRatios(BaseModel):
    liabilities_to_assets: float | None = None
    equity_ratio: float | None = None
    debt_to_assets: float | None = None
    debt_to_equity: float | None = None
    working_capital_ratio: float | None = None


class BalanceSheetInterpretation(BaseModel):
    summary: str
    strengths: list[str] = Field(default_factory=list)
    cautions: list[str] = Field(default_factory=list)


class BalanceSheetRedFlag(BaseModel):
    code: str
    severity: str
    metric: str
    message: str
    suggested_question: str


class BalanceSheetDataQuality(BaseModel):
    missing_fields: list[str] = Field(default_factory=list)
    estimated_fields: list[str] = Field(default_factory=list)
    consistency_warnings: list[str] = Field(default_factory=list)
    last_updated: str | None = None
    source: str


class BalanceSheetStrengthResponse(BaseModel):
    ticker: str
    period: str
    unit: str
    total_assets: float
    total_funding: float
    asset_items: list[BalanceSheetCompositionItem] = Field(default_factory=list)
    funding_items: list[BalanceSheetCompositionItem] = Field(default_factory=list)
    ratios: BalanceSheetRatios
    interpretation: BalanceSheetInterpretation
    red_flags: list[BalanceSheetRedFlag] = Field(default_factory=list)
    data_quality: BalanceSheetDataQuality


class HealthRadar(BaseModel):
    """0-100 scores for radar chart visualization."""
    profitability: float = 0
    growth: float = 0
    efficiency: float = 0
    liquidity: float = 0
    leverage: float = 0
    cash_quality: float = 0


class FinancialAnalysisResponse(BaseModel):
    ticker: str
    source: str
    fetched_at: datetime
    company_name: str | None = None
    exchange: str | None = None
    industry: str | None = None
    latest_period: str | None = None
    summary: FinancialMetricSnapshot
    health_radar: HealthRadar = Field(default_factory=HealthRadar)
    flags: list[FinancialFlag] = Field(default_factory=list)
    highlights: list[str] = Field(default_factory=list)
    provider_notes: list[str] = Field(default_factory=list)
    trends: list[FinancialTrendPoint] = Field(default_factory=list)
    periods: list[FinancialPeriodData] = Field(default_factory=list)


class FinancialImportRequest(BaseModel):
    dataset: FinancialDataset
