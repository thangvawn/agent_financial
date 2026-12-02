"""Unit and API checks for Quant Copilot service & endpoint."""
from __future__ import annotations

import asyncio

from fastapi.testclient import TestClient

from risk_dashboard.api.main import app
from risk_dashboard.modules.agentic_core.application.quant_copilot_service import (
    compute_bar_snapshot,
    run_quant_copilot,
)


def _sample_bars(count: int = 35) -> list[dict[str, float]]:
    return [
        {
            "open": 46000 + i * 120,
            "high": 46500 + i * 120,
            "low": 45700 + i * 120,
            "close": 46300 + i * 120,
            "volume": 1200000 + i * 25000,
        }
        for i in range(count)
    ]


def test_compute_bar_snapshot_computes_rsi_and_bounds():
    snap = compute_bar_snapshot(_sample_bars())
    assert snap["count"] == 35
    assert snap["support"] == 46300.0
    assert snap["resistance"] > snap["support"]
    assert 0.0 <= snap["rsi14"] <= 100.0


def test_run_quant_copilot_fallback_strategy(monkeypatch):
    monkeypatch.delenv("OPENAI_API_KEY", raising=False)
    out = asyncio.run(
        run_quant_copilot(
            {
                "ticker": "FPT",
                "prompt": "Viết chiến lược RSI quá bán cho FPT",
                "action_type": "strategy",
                "bars": _sample_bars(),
            }
        )
    )
    assert out["source"] == "quant_engine"
    assert out["mode"] == "strategy"
    assert "params:" in out["suggested_dsl"]
    assert "detect:" in out["suggested_dsl"]
    assert "act:" in out["suggested_dsl"]


def test_quant_copilot_endpoint_requires_authentication():
    client = TestClient(app)
    res = client.post(
        "/api/v1/public/agentic/quant-copilot",
        json={"prompt": "Phân tích FPT", "ticker": "FPT"},
    )
    assert res.status_code == 401


def test_snapshot_rsi_needs_warmup_and_handles_flat_price():
    bars = [dict(open=100, high=100, low=100, close=100, volume=1000)] * 15
    assert compute_bar_snapshot(bars[:14])["rsi14"] is None
    assert compute_bar_snapshot(bars)["rsi14"] == 50
