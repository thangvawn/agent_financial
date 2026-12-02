"""Unit check for deduplicating same-day upstream bars in daily Data Hub history."""
from __future__ import annotations

from risk_dashboard.modules.data_hub.application.feed_timeframes import dedupe_daily_points


def test_dedupe_daily_points_collapses_same_day_daily_bars():
    points = [
        {"date": "2022-12-27T00:00:00+00:00", "open": 42600.0, "high": 42710.0, "low": 42550.0, "close": 42600.0, "price": 42600.0, "volume": 123900.0},
        {"date": "2022-12-27T02:00:00+00:00", "open": 42650.0, "high": 43230.0, "low": 42370.0, "close": 42650.0, "price": 42650.0, "volume": 805200.0},
        {"date": "2022-12-28T00:00:00+00:00", "open": 42700.0, "high": 42900.0, "low": 42500.0, "close": 42800.0, "price": 42800.0, "volume": 500000.0},
    ]
    out = dedupe_daily_points(points, "1d")
    assert len(out) == 2
    assert out[0]["open"] == 42600.0
    assert out[0]["high"] == 43230.0
    assert out[0]["low"] == 42370.0
    assert out[0]["close"] == 42650.0
    assert out[0]["volume"] == 929100.0


def test_dedupe_daily_points_preserves_intraday_intervals():
    points = [
        {"date": "2026-11-18T02:00:00+00:00", "close": 46900.0},
        {"date": "2026-11-18T03:00:00+00:00", "close": 46950.0},
    ]
    assert len(dedupe_daily_points(points, "1h")) == 2
