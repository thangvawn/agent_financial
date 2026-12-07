"""Check publication dates and refresh the provider-backed financial cache."""
from __future__ import annotations

import argparse
import json
import os
from datetime import datetime, timezone
from pathlib import Path
from tempfile import NamedTemporaryFile

from risk_dashboard.data.financials import (
    _fetch_direct_statements, _financial_root_dir, load_cached_financial_dataset, save_financial_dataset,
)

PROVIDERS = {"direct-gateway", "vnstock-vci", "vnstock-kbs"}
REQUIRED = ("revenue", "net_income", "total_assets", "total_liabilities", "equity", "operating_cash_flow")


def latest_quarter(dataset):
    return max((p for p in dataset.periods if p.year and p.quarter),
               key=lambda p: (p.year, p.quarter), default=None)


def check_symbol(symbol, stored, refresh):
    latest = latest_quarter(stored)
    result = {"ticker": symbol, "cached_period": latest.period if latest else None,
              "checked_at": datetime.now(timezone.utc).isoformat(), "source": "Vietcap"}
    try:
        update = _fetch_direct_statements(symbol)
        published = max(update.publication_dates, default=None)
        if not published:
            raise ValueError("Nguồn chưa cung cấp ngày công bố.")
        result.update(published_period=published, published_at=update.publication_dates[published],
                      publication_dates=update.publication_dates)
        if refresh and (not latest or latest.period <= published):
            if latest_quarter(update).period != published:
                raise ValueError("Kỳ mới nhất chưa có ngày công bố khớp.")
            if any(not update.raw_statements.get(k, {}).get("rows") for k in ("income", "balance", "cash_flow")):
                raise ValueError("Nguồn trả thiếu bảng.")
            update.company_name = update.company_name or stored.company_name
            update.exchange = update.exchange or stored.exchange
            update.industry = update.industry or stored.industry
            new_periods = {p.period for p in update.periods}
            if any(set(table.get("periods", ())) - new_periods for table in stored.raw_statements.values()):
                raise ValueError("Nguồn mới thiếu kỳ có bảng gốc đã lưu.")
            older = [p for p in stored.periods if p.year and p.period not in new_periods]
            update.period_sources.update({p.period: stored.period_sources.get(p.period, stored.source) for p in older})
            update.period_fetched_at.update({p.period: stored.period_fetched_at.get(p.period, stored.fetched_at) for p in older})
            update.periods = sorted([*older, *update.periods], key=lambda p: (p.year or 0, p.quarter or 0))
            save_financial_dataset(update)
            persisted = load_cached_financial_dataset(symbol)
            if not persisted or persisted.fetched_at != update.fetched_at:
                raise ValueError("Đọc lại dữ liệu khác với phiên bản vừa cập nhật.")
            stored = update
            latest = latest_quarter(update)
            result["cached_period"] = latest.period
    except Exception as exc:
        result["error"] = str(exc)[:240]
    result["missing_fields"] = [key for key in REQUIRED if latest is None or getattr(latest, key) is None]
    return result


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--refresh", action="store_true", help="Update the checked provider datasets")
    args = parser.parse_args()
    root = _financial_root_dir()
    rows = []
    paths = sorted((root / "cache").glob("*.json"), key=lambda p: (p.stem not in ("FPT", "HPG", "VCB"), p.name))
    for path in paths:
        if not path.stem.isascii() or not path.stem.isalnum():
            continue
        cached = load_cached_financial_dataset(path.stem)
        if cached and cached.source in PROVIDERS:
            rows.append(check_symbol(path.stem, cached, args.refresh))
    index = root / "publications.json"
    with NamedTemporaryFile(mode="w", dir=root, encoding="utf-8", delete=False) as tmp:
        json.dump({row["ticker"]: row for row in rows}, tmp, ensure_ascii=False)
    os.replace(tmp.name, index)
    errors = sum("error" in r for r in rows)
    print(f"{len(rows)} tickers checked, {errors} errors. {index}")
    return int(not rows or errors > 0)


if __name__ == "__main__":
    raise SystemExit(main())
