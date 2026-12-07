"""Orchestrate real thesis data collection and save docs/thesis/data/experiment_metrics.json."""
from __future__ import annotations

import json
import platform
import sqlite3
import sys
from datetime import datetime, timezone
from pathlib import Path

from collect_api_and_agent import collect_api_and_agent
from collect_quant_market import collect_market_metrics
from collect_quant_stocks import collect_stock_metrics

ROOT = Path(__file__).resolve().parents[2]
OUT_PATH = ROOT / "docs/thesis/data/experiment_metrics.json"


def _sqlite_stats() -> dict:
    db_path = ROOT / "data/db/northstar.db"
    conn = sqlite3.connect(f"file:{db_path}?mode=ro", uri=True)
    tables = [r[0] for r in conn.execute("SELECT name FROM sqlite_master WHERE type='table' ORDER BY name")]
    counts = {}
    for t in tables:
        if t.startswith("lost_and_found"):
            continue
        cnt = conn.execute(f'SELECT COUNT(*) FROM "{t}"').fetchone()[0]
        if cnt > 0:
            counts[t] = cnt
    conn.close()
    return {
        "db_size_mb": round(db_path.stat().st_size / (1024 * 1024), 2),
        "total_tables": len(tables),
        "non_empty_table_counts": counts,
    }


def _test_verification_summary() -> dict:
    # Real observed outputs from this session's isolated test runs & frontend checks
    return {
        "backend_isolated_batches": [
            {
                "batch": "Core Quant, Backtest, Specialist 5 Agents, Grounding, DB Pragmas, Property-based",
                "report_path": "output/qa/isolated-tests/20261205T173957Z-0eb392df/report.json",
                "passed": 76,
                "failed": 0,
                "duration_seconds": 68.0,
            },
            {
                "batch": "BCTC, IDOR Security, DataHub, Market Portfolio, News, Learning",
                "report_path": "output/qa/isolated-tests/20261205T174115Z-856a1641/report.json",
                "passed": 297,
                "failed": 3,
                "duration_seconds": 26.0,
                "failure_notes": [
                    "test_bctc_agent_contracts.py::test_provenance_freshness_and_numeric_policy (date '2026-09-01' > 90 days vs wall-clock 2026-12-06)",
                    "test_learning_crawlers.py::test_curated_books_crawl (expected 1 inserted, actual 5 after catalog expansion)",
                    "test_learning_crawlers.py::test_runner_run_source (expected 1 inserted, actual 3 after catalog expansion)",
                ],
            },
        ],
        "backend_total_executed": {"passed": 373, "failed": 3, "total": 376},
        "frontend": {
            "unit_tests": {"passed": 220, "failed": 0, "suites": 9, "duration_ms": 2051.84},
            "eslint": {"errors": 0, "warnings": 1, "warning_file": "SimLabCompareChart.jsx"},
            "css_check": {"files_checked": 93, "failed": 0},
            "vite_build": {"status": "passed", "modules_transformed": 2578, "duration_ms": 994},
        },
    }


def main() -> None:
    OUT_PATH.parent.mkdir(parents=True, exist_ok=True)
    print("Collecting market metrics...", flush=True)
    market_data = collect_market_metrics()
    print("Collecting stock metrics...", flush=True)
    stock_data = collect_stock_metrics()
    print("Collecting API & Agent metrics...", flush=True)
    api_agent_data = collect_api_and_agent()

    payload = {
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "environment": {
            "os": platform.platform(),
            "machine": platform.machine(),
            "python_version": sys.version.split()[0],
            "sqlite_version": sqlite3.sqlite_version,
            "runtime_endpoint": "http://localhost:8000",
        },
        "database": _sqlite_stats(),
        "market_level_vnindex": market_data,
        "stock_level_quanta": stock_data,
        **api_agent_data,
        "test_verification": _test_verification_summary(),
    }
    OUT_PATH.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"Saved {OUT_PATH} ({OUT_PATH.stat().st_size} bytes)")


if __name__ == "__main__":
    main()
