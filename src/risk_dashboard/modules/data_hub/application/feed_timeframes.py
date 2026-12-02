from __future__ import annotations

from datetime import timezone
from typing import Any

import pandas as pd

from risk_dashboard.modules.data_hub.application.feed_catalog import _utc_now_iso

_SUPPORTED_HISTORY_INTERVALS = {"1m", "5m", "15m", "30m", "1h", "4h", "1d", "1wk", "1mo", "1y"}
_VALID_HISTORY_PERIODS = {"1d", "5d", "7d", "1mo", "60d", "3mo", "6mo", "1y", "2y", "3y", "5y", "10y", "max"}
_PANDAS_LEGACY_FREQ = {"ME": "M", "YE": "Y"}

_PERIOD_TO_DAYS = {
    "1d": 5,
    "5d": 10,
    "7d": 10,
    "1mo": 35,
    "60d": 65,
    "3mo": 100,
    "6mo": 200,
    "1y": 380,
    "2y": 760,
    "3y": 1140,
    "5y": 1900,
    "10y": 3800,
    "max": 15000,
}

_VNSTOCK_INTERVAL_MAP = {
    "1m": "1m",
    "5m": "5m",
    "15m": "15m",
    "30m": "30m",
    "1h": "1H",
    "4h": "1H",
    "1d": "1D",
    "1wk": "1W",
    "1mo": "1M",
    "1y": "1M",
}


def _history_cache_ttl_seconds(interval: str) -> int:
    """Return cache TTL in seconds scaled to bar granularity."""
    norm = (interval or "1d").lower()
    if norm == "1m":
        return 20
    if norm in {"5m", "15m", "30m"}:
        return 45
    if norm in {"1h", "4h"}:
        return 120
    return 600


def _normalize_requested_period(period: str) -> str:
    return period if period in _VALID_HISTORY_PERIODS else "max"


def _normalize_history_period(period: str, interval: str) -> str:
    """Clamp period to provider-supported ranges for intraday intervals."""
    safe_period = _normalize_requested_period(period)
    if interval == "1m" and safe_period not in {"1d", "5d", "7d"}:
        return "7d"
    if interval in {"5m", "15m", "30m"} and safe_period not in {"1d", "5d", "7d", "1mo", "60d"}:
        return "60d"
    if interval in {"1h", "4h"} and safe_period not in {"5d", "7d", "1mo", "60d", "3mo", "6mo", "1y", "2y"}:
        return "2y"
    if interval == "1y" and safe_period in {"1d", "5d", "7d", "1mo", "60d", "3mo", "6mo", "1y", "2y"}:
        return "5y"
    return safe_period


def _period_to_days(period: str) -> int:
    return _PERIOD_TO_DAYS.get(period, 200)


def _vnstock_interval(interval: str) -> str:
    return _VNSTOCK_INTERVAL_MAP.get(interval, "1D")


def _download_interval_for_history(interval: str) -> str:
    normalized = interval if interval in _SUPPORTED_HISTORY_INTERVALS else "1d"
    if normalized in {"1h", "4h"}:
        return "60m"
    if normalized == "1y":
        return "1mo"
    return normalized


def _resample_compat(frame: pd.DataFrame, rule: str):
    """Use pandas 2.2+ aliases ('ME'/'YE') with automatic fallback to pandas 2.1 ('M'/'Y')."""
    try:
        return frame.resample(rule)
    except ValueError:
        legacy_rule = _PANDAS_LEGACY_FREQ.get(rule)
        if legacy_rule:
            return frame.resample(legacy_rule)
        raise


def _resample_history_frame(frame: pd.DataFrame, interval: str) -> pd.DataFrame:
    if frame.empty:
        return frame
    agg = {"open": "first", "high": "max", "low": "min", "close": "last", "volume": "sum"}
    if interval == "4h":
        return _resample_compat(frame, "4h").agg(agg).dropna(subset=["open", "high", "low", "close"])
    if interval == "1y":
        return _resample_compat(frame, "YE").agg(agg).dropna(subset=["open", "high", "low", "close"])
    return frame


def _resample_vnstock_frame(frame: pd.DataFrame | None, interval: str) -> pd.DataFrame:
    if frame is None or frame.empty:
        return pd.DataFrame()
    rule = {"1wk": "W-FRI", "1mo": "ME", "1y": "YE"}.get(interval)
    if not rule:
        return frame
    date_col = "time" if "time" in frame.columns else frame.columns[0]
    work = frame.copy()
    work["_ts"] = pd.to_datetime(work[date_col], errors="coerce")
    work = work.dropna(subset=["_ts"]).sort_values("_ts").set_index("_ts")
    if work.empty:
        return pd.DataFrame()
    agg_cols: dict[str, str] = {"close": "last"}
    for col, fn in (("open", "first"), ("high", "max"), ("low", "min"), ("volume", "sum")):
        if col in work.columns:
            agg_cols[col] = fn
    resampled = _resample_compat(work, rule).agg(agg_cols).dropna(subset=["close"])
    return resampled.reset_index().rename(columns={"_ts": "time"})


def _history_point_limit(interval: str) -> int:
    norm = interval.lower() if interval else "1d"
    if norm in {"1m", "5m", "15m", "30m", "1h", "4h"}:
        return 12000
    if norm in {"1wk", "1mo", "1y", "1w", "1m"}:
        return 10000
    return 30000


def dedupe_daily_points(points: list[dict[str, Any]], interval: str) -> list[dict[str, Any]]:
    """Collapse upstream same-day bars on daily feeds while retaining full session OHLCV."""
    if interval != "1d" or len(points) < 2:
        return points
    merged: dict[str, dict[str, Any]] = {}
    for pt in points:
        day = str(pt.get("date") or "")[:10]
        if not day:
            continue
        prev = merged.get(day)
        if prev is None:
            merged[day] = dict(pt)
        else:
            prev["high"] = max(float(prev.get("high") or prev["close"]), float(pt.get("high") or pt["close"]))
            prev["low"] = min(float(prev.get("low") or prev["close"]), float(pt.get("low") or pt["close"]))
            prev["close"] = pt.get("close", prev["close"])
            prev["price"] = pt.get("price", prev["price"])
            prev["volume"] = round(float(prev.get("volume") or 0) + float(pt.get("volume") or 0), 4)
            prev["date"] = pt.get("date", prev["date"])
    return list(merged.values())


def _series_updated_at(series: pd.Series) -> str:
    try:
        ts = pd.Timestamp(series.index[-1])
        ts = ts.tz_localize(timezone.utc) if ts.tzinfo is None else ts.tz_convert(timezone.utc)
        return ts.isoformat()
    except Exception:
        return _utc_now_iso()

