"""Property-based tests turning historical backtest bugs into universal invariants.

Covers bug classes from docs/project/memory/sessions/2026-11-18-logic-fixes.md:
- Fixed initial share count so round-trip price paths yield 0% return.
- Max drawdown includes initial capital and is always <= 0.
- Return & drawdown are invariant to initial capital scaling.
- Weight normalization always produces a valid probability simplex.
- Reversed date ranges are always rejected.
"""
from __future__ import annotations

import random
from datetime import date, timedelta

import numpy as np
import pandas as pd
import pytest

from risk_dashboard.engines.quant.backtest import (
    compute_buy_and_hold,
    normalize_weights,
    parse_ticker_list,
    validate_date_range,
)

SEED = 20261204


def _random_price_frame(
    rng: random.Random, n_assets: int, n_days: int, *, round_trip: bool = False
) -> pd.DataFrame:
    idx = pd.date_range("2024-01-02", periods=n_days, freq="B")
    data: dict[str, list[float]] = {}
    for i in range(n_assets):
        start = rng.uniform(10.0, 200.0)
        prices = [start]
        for _ in range(n_days - 1):
            step = rng.uniform(-0.07, 0.07)
            prices.append(max(1.0, prices[-1] * (1.0 + step)))
        if round_trip:
            prices[-1] = prices[0]
        data[f"T{i}"] = prices
    return pd.DataFrame(data, index=idx)


def test_property_buy_and_hold_round_trip_return_is_zero() -> None:
    rng = random.Random(SEED)
    for _ in range(40):
        n_assets = rng.randint(1, 5)
        n_days = rng.randint(20, 60)
        close = _random_price_frame(rng, n_assets, n_days, round_trip=True)
        raw_weights = {col: rng.uniform(0.1, 10.0) for col in close.columns}
        weights = normalize_weights(list(close.columns), equal_weight=False, weights=raw_weights)
        capital = rng.uniform(10_000.0, 100_000_000.0)

        out = compute_buy_and_hold(close, weights, capital)
        assert out["metrics"]["total_return_pct"] == pytest.approx(0.0, abs=1e-6)


def test_property_drawdown_non_positive_and_captures_day1_drop() -> None:
    rng = random.Random(SEED + 1)
    for _ in range(40):
        drop_pct = rng.uniform(0.02, 0.45)
        n_days = rng.randint(20, 45)
        idx = pd.date_range("2024-01-02", periods=n_days, freq="B")
        p0 = rng.uniform(20.0, 150.0)
        prices = [p0, p0 * (1.0 - drop_pct)]
        for _ in range(n_days - 2):
            prices.append(p0 * rng.uniform(1.0 - drop_pct, 1.3))
        close = pd.DataFrame({"FPT": prices}, index=idx)

        out = compute_buy_and_hold(close, {"FPT": 1.0}, 1_000_000.0)
        dd_series = out["series"]["drawdown_pct"]
        dd_values = [pt["value"] if isinstance(pt, dict) else pt for pt in dd_series]
        assert all(val <= 1e-9 for val in dd_values)
        assert out["metrics"]["max_drawdown_pct"] <= -drop_pct * 100.0 + 1e-4


def test_property_buy_and_hold_scale_invariant_to_capital() -> None:
    rng = random.Random(SEED + 2)
    for _ in range(30):
        close = _random_price_frame(rng, rng.randint(1, 4), rng.randint(20, 45))
        weights = normalize_weights(list(close.columns), equal_weight=True, weights=None)
        cap_a = rng.uniform(50_000.0, 5_000_000.0)
        cap_b = cap_a * rng.uniform(0.2, 25.0)

        out_a = compute_buy_and_hold(close, weights, cap_a)
        out_b = compute_buy_and_hold(close, weights, cap_b)
        assert out_a["metrics"]["total_return_pct"] == pytest.approx(
            out_b["metrics"]["total_return_pct"], abs=1e-6
        )
        assert out_a["metrics"]["max_drawdown_pct"] == pytest.approx(
            out_b["metrics"]["max_drawdown_pct"], abs=1e-6
        )


def test_property_weight_simplex_and_ticker_idempotency() -> None:
    rng = random.Random(SEED + 3)
    alphabet = ["fpt", "hpg", "vcb", "vic", "mwg", "ssi", "acb"]
    for _ in range(60):
        raw = [
            f" {rng.choice(alphabet).upper() if rng.random() > 0.5 else rng.choice(alphabet)} "
            for _ in range(rng.randint(1, 8))
        ]
        parsed = parse_ticker_list(raw)
        assert parse_ticker_list(parsed) == parsed
        assert len(parsed) == len(set(parsed))

        raw_w = {t: rng.uniform(0.01, 500.0) for t in parsed}
        norm = normalize_weights(parsed, equal_weight=False, weights=raw_w)
        assert np.isclose(sum(norm.values()), 1.0, atol=1e-9)
        assert all(v > 0.0 for v in norm.values())


def test_property_date_range_antisymmetry() -> None:
    rng = random.Random(SEED + 4)
    base = date(2015, 1, 1)
    for _ in range(100):
        d1 = base + timedelta(days=rng.randint(0, 3500))
        delta = rng.randint(1, 1000)
        d2 = d1 + timedelta(days=delta)
        validate_date_range(d1, d2)
        with pytest.raises(ValueError):
            validate_date_range(d2, d1)
