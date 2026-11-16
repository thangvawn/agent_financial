from __future__ import annotations

import csv
import re

from fastapi import HTTPException

from risk_dashboard.modules.financials_product.application.upload_session import (
    _normalize_upload_header,
    _parse_upload_number,
)
from risk_dashboard.schemas.financials import FinancialDataset, FinancialPeriodData

MAX_FINANCIAL_UPLOAD_BYTES = 20 * 1024 * 1024

SUPPORTED_UPLOAD_EXTENSIONS: dict[str, str] = {
    ".pdf": "pdf_text_or_ocr",
    ".xlsx": "excel_sheet_parse",
    ".xls": "excel_sheet_parse",
    ".csv": "csv_row_import",
    ".docx": "docx_table_extract",
    ".png": "image_ocr",
    ".jpg": "image_ocr",
    ".jpeg": "image_ocr",
}

_UPLOAD_METRIC_ALIASES: dict[str, tuple[str, ...]] = {
    "revenue": ("doanh thu thuan", "doanh thu", "revenue", "net revenue"),
    "gross_profit": ("lai gop", "loi nhuan gop", "gross profit"),
    "operating_profit": ("lai lo tu hoat dong kinh doanh", "loi nhuan hoat dong", "operating profit", "operating income"),
    "net_income": ("loi nhuan sau thue", "lnst", "net income", "net profit"),
    "total_assets": ("tong cong tai san", "tong tai san", "total assets"),
    "total_liabilities": ("no phai tra", "tong no phai tra", "total liabilities"),
    "equity": ("von chu so huu", "von chu", "equity", "shareholders equity"),
    "cash": ("tien va tuong duong tien", "tien mat", "cash", "cash equivalents"),
    "short_term_debt": ("no vay ngan han", "vay ngan han", "short term debt"),
    "long_term_debt": ("no vay dai han", "vay dai han", "long term debt"),
    "current_assets": ("tai san ngan han", "current assets"),
    "current_liabilities": ("no ngan han", "current liabilities"),
    "inventory": ("hang ton kho", "inventory"),
    "receivables": ("cac khoan phai thu", "phai thu", "receivables", "accounts receivable"),
    "operating_cash_flow": ("hoat dong sxkd", "luu chuyen tien te rong tu cac hoat dong sxkd", "operating cash flow", "cfo"),
    "investing_cash_flow": ("luu chuyen tu hoat dong dau tu", "investing cash flow", "cfi"),
    "financing_cash_flow": ("luu chuyen tien tu hoat dong tai chinh", "financing cash flow", "cff"),
    "capex": ("mua sam tscd", "chi dau tu tai san co dinh", "capital expenditure", "capex"),
}

_UPLOAD_COLUMN_ALIASES: dict[str, tuple[str, ...]] = {
    "ticker": ("cp", "ma cp", "ticker", "symbol"),
    "year": ("nam", "year", "financial year"),
    "quarter": ("ky", "quy", "quarter", "q"),
    **_UPLOAD_METRIC_ALIASES,
}


def _match_alias(value: object, table: dict[str, tuple[str, ...]]) -> str | None:
    normalized = _normalize_upload_header(value)
    for canonical, candidates in table.items():
        if any(c == normalized or (len(c) > 1 and c in normalized) for c in candidates):
            return canonical
    return None


def _upload_column_mapping(fieldnames: list[str]) -> dict[str, str]:
    mapping: dict[str, str] = {}
    for field in fieldnames:
        canonical = _match_alias(field, _UPLOAD_COLUMN_ALIASES)
        if canonical:
            mapping.setdefault(canonical, field)
    return mapping


def _upload_metric_key(value: object) -> str | None:
    return _match_alias(value, _UPLOAD_METRIC_ALIASES)


def _wide_period_header(value: object) -> tuple[str, int, int | None] | None:
    match = re.fullmatch(r"((?:19|20)\d{2})(?:[-/]?Q([1-4]))?", str(value or "").strip().upper().replace(" ", ""))
    if not match:
        return None
    year = int(match.group(1))
    quarter = int(match.group(2)) if match.group(2) else None
    return (f"{year}-Q{quarter}" if quarter else str(year), year, quarter)


def _parse_wide_csv(reader: csv.DictReader[str], wide_periods: list[tuple[str, tuple[str, int, int | None]]], metric_field: str) -> tuple[list[FinancialPeriodData], list[str]]:
    wide_values: dict[str, dict[str, float | None]] = {}
    wide_meta = {parsed[0]: parsed for _, parsed in wide_periods}
    seen_metric_periods: set[tuple[str, str]] = set()
    errors: list[str] = []
    for row_number, row in enumerate(reader, start=2):
        metric = _upload_metric_key(row.get(metric_field))
        if metric is None:
            continue
        for period_field, (label, _, _) in wide_periods:
            try:
                if (metric, label) in seen_metric_periods:
                    raise ValueError(f"Dòng {row_number}: chỉ tiêu '{metric}' bị lặp ở kỳ '{label}'.")
                seen_metric_periods.add((metric, label))
                wide_values.setdefault(label, {})[metric] = _parse_upload_number(row.get(period_field), field=period_field, row_number=row_number)
            except (ValueError, TypeError) as exc:
                errors.append(str(exc))
    periods = [FinancialPeriodData(period=lbl, year=wide_meta[lbl][1], quarter=wide_meta[lbl][2], **vals) for lbl, vals in wide_values.items()]
    return periods, errors


def _parse_tall_csv(reader: csv.DictReader[str], mapping: dict[str, str]) -> tuple[list[FinancialPeriodData], str | None, list[str]]:
    periods: list[FinancialPeriodData] = []
    row_ticker: str | None = None
    errors: list[str] = []
    seen_periods: set[str] = set()
    for row_number, row in enumerate(reader, start=2):
        try:
            raw_year = _parse_upload_number(row.get(mapping["year"]), field=mapping["year"], row_number=row_number)
            if raw_year is None or raw_year != int(raw_year) or not 1900 <= int(raw_year) <= 2100:
                raise ValueError(f"Dòng {row_number}, trường '{mapping['year']}': năm phải là số nguyên từ 1900 đến 2100.")
            year_val = int(raw_year)
            q_field = mapping.get("quarter", "quarter")
            raw_q = _parse_upload_number(row.get(mapping["quarter"]), field=q_field, row_number=row_number) if mapping.get("quarter") else None
            if raw_q is not None and (raw_q != int(raw_q) or int(raw_q) not in {1, 2, 3, 4}):
                raise ValueError(f"Dòng {row_number}, trường '{q_field}': quý phải là 1, 2, 3 hoặc 4.")
            quarter_val = int(raw_q) if raw_q is not None else None
            label = f"{year_val}-Q{quarter_val}" if quarter_val else str(year_val)
            if label in seen_periods:
                raise ValueError(f"Dòng {row_number}: kỳ '{label}' bị lặp.")
            seen_periods.add(label)
            ticker_val = str(row.get(mapping["ticker"]) or "").strip().upper() if mapping.get("ticker") else ""
            if ticker_val:
                if row_ticker and ticker_val != row_ticker:
                    raise ValueError(f"Dòng {row_number}: mã CP '{ticker_val}' khác mã '{row_ticker}' ở các dòng trước.")
                row_ticker = ticker_val
            vals = {c: _parse_upload_number(row.get(sf), field=sf, row_number=row_number) for c, sf in mapping.items() if c not in {"ticker", "year", "quarter"}}
            periods.append(FinancialPeriodData(period=label, year=year_val, quarter=quarter_val, **vals))
        except (ValueError, TypeError) as exc:
            errors.append(str(exc))
    return periods, row_ticker, errors


def parse_uploaded_csv_dataset(file_path: str, *, metadata_ticker: str | None) -> FinancialDataset:
    """Parse uploaded CSV (tall or matrix format) into a validated FinancialDataset."""
    with open(file_path, "r", encoding="utf-8-sig", newline="") as csvfile:
        reader = csv.DictReader(csvfile)
        fieldnames = [f for f in (reader.fieldnames or []) if f]
        if not fieldnames:
            raise HTTPException(status_code=422, detail="CSV không có hàng tiêu đề.")
        mapping = _upload_column_mapping(fieldnames)
        wide_periods = [(f, parsed) for f in fieldnames if (parsed := _wide_period_header(f)) is not None]
        metric_field = next((f for f in fieldnames if _normalize_upload_header(f) in {"metric", "line item", "item", "chi tieu", "khoan muc", "chi tieu tai chinh"}), None)
        wide_mode = "year" not in mapping and bool(wide_periods) and metric_field is not None
        if "year" not in mapping and not wide_mode:
            raise HTTPException(status_code=422, detail={"message": "CSV thiếu cột kỳ báo cáo bắt buộc.", "missing_fields": ["year"], "accepted_shapes": ["Một dòng cho mỗi kỳ: year, quarter, revenue, net_income", "Ma trận: metric, 2023, 2024, 2025"]})
        if wide_mode:
            assert metric_field is not None
            periods_data, row_errors = _parse_wide_csv(reader, wide_periods, metric_field)
            row_ticker = None
        else:
            periods_data, row_ticker, row_errors = _parse_tall_csv(reader, mapping)
        if row_errors:
            raise HTTPException(status_code=422, detail={"message": "CSV có dữ liệu không hợp lệ.", "errors": row_errors[:50]})
        if not periods_data:
            raise HTTPException(status_code=422, detail="CSV không có dòng dữ liệu hợp lệ.")
        dataset_ticker = (metadata_ticker or row_ticker or "UNKNOWN").upper().strip()
        if row_ticker and metadata_ticker and dataset_ticker != metadata_ticker.upper().strip():
            raise HTTPException(status_code=422, detail="Mã CP trong CSV không khớp với mã đã chọn khi tải lên.")
    return FinancialDataset(ticker=dataset_ticker, source="user_upload", company_name=f"CTCP {dataset_ticker}", periods=periods_data)
