from __future__ import annotations

from typing import Any

import pandas as pd

from risk_dashboard.modules.data_hub.application.feed_catalog import (
    FeedInstrument,
    _is_vn_stock_equity,
    _timestamp_iso,
    _utc_now_iso,
)
from risk_dashboard.modules.data_hub.application.feed_timeframes import (
    _download_interval_for_history,
    _history_point_limit,
    _normalize_history_period,
    _period_to_days,
    _resample_history_frame,
    _resample_vnstock_frame,
    _vnstock_interval,
)
from risk_dashboard.modules.data_hub.application.feed_yahoo_helpers import _extract_ohlcv_frame
from risk_dashboard.modules.data_hub.application.quote_quality import finite_number
from risk_dashboard.platform.security.commercial_guard import non_commercial_feed_disabled


def fetch_yahoo_history(*, instrument: FeedInstrument, period: str, interval: str) -> dict[str, Any]:
    """Fetch normalized OHLCV history points from Yahoo Finance."""
    if non_commercial_feed_disabled():
        return {"as_of": _utc_now_iso(), "source": "disabled_commercial_mode", "points": []}
    safe_period = _normalize_history_period(period, interval)
    safe_interval = _download_interval_for_history(interval)

    from risk_dashboard.modules.data_hub.application import global_market_feed as _facade

    try:
        frame = _facade.download_yahoo(
            tickers=instrument.yahoo_symbol,
            period=safe_period,
            interval=safe_interval,
            auto_adjust=True,
            progress=False,
            threads=False,
        )
    except Exception:
        return {"as_of": _utc_now_iso(), "source": "yahoo_finance", "points": []}

    normalized = _resample_history_frame(_extract_ohlcv_frame(frame, instrument.yahoo_symbol), interval)
    points: list[dict[str, Any]] = []
    previous: float | None = None
    for index, row in normalized.tail(_history_point_limit(interval)).iterrows():
        value = row.get("close")
        if pd.isna(value):
            continue
        price = float(value)
        change_pct = ((price - previous) / previous) * 100 if previous else 0.0
        previous = price
        points.append(
            {
                "date": _timestamp_iso(index),
                "price": round(price, 6),
                "open": round(float(row.get("open", price)), 6),
                "high": round(float(row.get("high", price)), 6),
                "low": round(float(row.get("low", price)), 6),
                "close": round(price, 6),
                "volume": finite_number(row.get("volume")),
                "change_pct": round(change_pct, 4),
            }
        )
    return {"as_of": _utc_now_iso(), "source": "yahoo_finance", "points": points}


def fetch_vnstock_history(*, instrument: FeedInstrument, period: str, interval: str) -> dict[str, Any]:
    """Fetch normalized OHLCV history points for Vietnam tickers and indices."""
    if non_commercial_feed_disabled():
        return {"as_of": _utc_now_iso(), "source": "disabled_commercial_mode", "points": []}

    from risk_dashboard.modules.data_hub.application import global_market_feed as _facade

    days = _period_to_days(period)
    vn_symbol = instrument.vn_symbol or instrument.symbol
    if interval in {"1wk", "1mo", "1y"}:
        frame = _resample_vnstock_frame(
            _facade._fetch_vnstock_dataframe(vn_symbol, days=days, interval="1D"),
            interval,
        )
        if frame is None or frame.empty:
            frame = _facade._fetch_vnstock_dataframe(vn_symbol, days=days, interval=_vnstock_interval(interval))
    else:
        frame = _facade._fetch_vnstock_dataframe(vn_symbol, days=days, interval=_vnstock_interval(interval))
    if frame is None or frame.empty:
        return {"as_of": _utc_now_iso(), "source": "vnstock", "points": []}

    scale = 1000.0 if _is_vn_stock_equity(instrument) else 1.0
    sub = frame.tail(_history_point_limit(interval))
    if sub.empty:
        return {"as_of": _utc_now_iso(), "source": "vnstock", "points": []}

    date_col = "time" if "time" in sub.columns else sub.columns[0]
    raw_dates = sub[date_col].tolist()
    raw_closes = sub["close"].tolist()
    raw_opens = sub["open"].tolist() if "open" in sub.columns else raw_closes
    raw_highs = sub["high"].tolist() if "high" in sub.columns else raw_closes
    raw_lows = sub["low"].tolist() if "low" in sub.columns else raw_closes
    raw_vols = sub["volume"].tolist() if "volume" in sub.columns else [0.0] * len(sub)

    points: list[dict[str, Any]] = []
    previous: float | None = None
    for i in range(len(sub)):
        close_val = raw_closes[i]
        if close_val is None or (isinstance(close_val, float) and pd.isna(close_val)):
            continue
        price = float(close_val) * scale
        change_pct = ((price - previous) / previous) * 100 if previous else 0.0
        previous = price
        open_v = raw_opens[i] if raw_opens[i] is not None and not pd.isna(raw_opens[i]) else close_val
        high_v = raw_highs[i] if raw_highs[i] is not None and not pd.isna(raw_highs[i]) else close_val
        low_v = raw_lows[i] if raw_lows[i] is not None and not pd.isna(raw_lows[i]) else close_val
        vol_v = raw_vols[i] if raw_vols[i] is not None and not pd.isna(raw_vols[i]) else 0.0
        points.append(
            {
                "date": _timestamp_iso(raw_dates[i]),
                "price": round(price, 6),
                "open": round(float(open_v) * scale, 6),
                "high": round(float(high_v) * scale, 6),
                "low": round(float(low_v) * scale, 6),
                "close": round(price, 6),
                "volume": round(float(vol_v), 4),
                "change_pct": round(change_pct, 4),
            }
        )
    return {"as_of": _utc_now_iso(), "source": "vnstock", "points": points}

