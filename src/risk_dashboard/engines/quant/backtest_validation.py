from __future__ import annotations

import re
from datetime import date
from typing import Any

_MAX_TICKERS = 30
_MAX_RANGE_DAYS = 365 * 10
RISK_FREE_ANNUAL = 0.045
_MIN_DAYS_VAR = 30
_MIN_DAYS_BENCHMARK_RELATIVE = 30
_ROLLING_VOL_WINDOW = 21
_DEFAULT_BTC_SYMBOL = "BTC-USD"
_SUPPORTED_INTERVALS = {"1m", "5m", "15m", "30m", "1h", "4h", "1d", "1wk", "1mo", "1y"}
_ANNUALIZATION_PERIODS = {
    "1m": 365 * 24 * 60,
    "5m": 365 * 24 * 12,
    "15m": 365 * 24 * 4,
    "30m": 365 * 24 * 2,
    "1h": 252 * 6,
    "4h": 252 * 2,
    "1d": 252,
    "1wk": 52,
    "1mo": 12,
    "1y": 1,
}


def _clean_ticker(raw: str) -> str:
    return re.sub(r"[^A-Za-z0-9]", "", raw.strip()).upper()


def parse_ticker_list(tickers: list[str]) -> list[str]:
    """Validate and deduplicate ticker symbols."""
    out: list[str] = []
    for x in tickers:
        t = _clean_ticker(x)
        if t and t not in out:
            out.append(t)
    if not out:
        raise ValueError("Cần ít nhất một mã hợp lệ.")
    if len(out) > _MAX_TICKERS:
        raise ValueError(f"Tối đa {_MAX_TICKERS} mã.")
    return out


def normalize_weights(
    tickers: list[str],
    *,
    equal_weight: bool,
    weights: dict[str, float] | None,
) -> dict[str, float]:
    """Normalize portfolio weights to sum to 1.0 or assign equal weights."""
    if equal_weight or not weights:
        w = 1.0 / len(tickers)
        return {t: w for t in tickers}

    cleaned: dict[str, float] = {}
    for k, v in weights.items():
        tk = _clean_ticker(k)
        if tk in tickers:
            cleaned[tk] = float(v)

    if set(cleaned.keys()) != set(tickers):
        missing = set(tickers) - set(cleaned.keys())
        raise ValueError(f"Thiếu trọng số cho các mã: {', '.join(sorted(missing))}")

    s = sum(cleaned.values())
    if s <= 0:
        raise ValueError("Tổng trọng số phải > 0.")
    return {k: cleaned[k] / s for k in tickers}


def validate_date_range(start: date, end: date) -> None:
    if end <= start:
        raise ValueError("end_date phải sau start_date.")
    if (end - start).days > _MAX_RANGE_DAYS:
        raise ValueError(f"Khoảng thời gian tối đa {_MAX_RANGE_DAYS // 365} năm.")


def _normalize_interval(interval: str | None) -> str:
    value = str(interval or "1d").strip().lower()
    if value not in _SUPPORTED_INTERVALS:
        raise ValueError("timeframe chỉ hỗ trợ 1m, 5m, 15m, 30m, 1h, 4h, 1d, 1wk, 1mo hoặc 1y.")
    return value


def _bars_per_year(interval: str) -> int:
    return _ANNUALIZATION_PERIODS.get(interval, 252)


def _validate_interval_date_range(start: date, end: date, interval: str) -> None:
    days = (end - start).days
    if interval == "1m" and days > 7:
        raise ValueError("timeframe 1m hiện chỉ hỗ trợ tối đa khoảng 7 ngày dữ liệu.")
    if interval in {"5m", "15m", "30m"} and days > 60:
        raise ValueError("timeframe phút hiện chỉ hỗ trợ tối đa khoảng 60 ngày dữ liệu.")
    if interval in {"1h", "4h"} and days > 370:
        raise ValueError("timeframe intraday hiện chỉ hỗ trợ tối đa khoảng 1 năm dữ liệu.")


def validate_backtest_window(start: date, end: date, interval: str) -> str:
    validate_date_range(start, end)
    normalized = _normalize_interval(interval)
    _validate_interval_date_range(start, end, normalized)
    return normalized


def _download_interval_for(interval: str) -> str:
    if interval in {"1m", "5m", "15m", "30m"}:
        return interval
    if interval in {"1h", "4h"}:
        return "60m"
    if interval == "1y":
        return "1mo"
    return interval


def _clean_strategy_config(strategy: dict[str, Any] | None) -> dict[str, float]:
    raw = dict(strategy or {})
    return {
        "volume_spike_multiplier": float(raw.get("volume_spike_multiplier", 2.0)),
        "btc_daily_change_min_pct": float(raw.get("btc_daily_change_min_pct", 3.0)),
        "stop_loss_pct": float(raw.get("stop_loss_pct", 4.0)),
    }


def _validate_strategy_config(config: dict[str, float]) -> None:
    if config["volume_spike_multiplier"] < 1.0:
        raise ValueError("volume_spike_multiplier phải >= 1.0.")
    if not (-50.0 <= config["btc_daily_change_min_pct"] <= 50.0):
        raise ValueError("btc_daily_change_min_pct phải nằm trong [-50, 50].")
    if not (0.1 <= config["stop_loss_pct"] <= 50.0):
        raise ValueError("stop_loss_pct phải nằm trong [0.1, 50].")

