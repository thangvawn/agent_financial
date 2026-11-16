from __future__ import annotations

from typing import Any

import pandas as pd

from risk_dashboard.modules.data_hub.application.feed_catalog import (
    GLOBAL_MARKET_INSTRUMENTS,
    _utc_now_iso,
)
from risk_dashboard.modules.data_hub.application.feed_timeframes import _series_updated_at
from risk_dashboard.modules.data_hub.application.feed_yahoo_helpers import (
    _exchange_timezone,
    _extract_close_series,
    _extract_field_series,
    _previous_close,
    _same_exchange_day,
)
from risk_dashboard.modules.data_hub.application.quote_quality import finite_number
from risk_dashboard.platform.security.commercial_guard import non_commercial_feed_disabled

_SNAPSHOT_INTRADAY_INTERVAL = "5m"


def _download_yahoo_frames(tickers: list[str]) -> tuple[pd.DataFrame, pd.DataFrame]:
    from risk_dashboard.modules.data_hub.application import global_market_feed as _facade

    try:
        daily_frame = _facade.download_yahoo(
            tickers=tickers,
            period="5d",
            interval="1d",
            auto_adjust=True,
            progress=False,
            threads=True,
        )
    except Exception:
        daily_frame = pd.DataFrame()
    try:
        intraday_frame = _facade.download_yahoo(
            tickers=tickers,
            period="1d",
            interval=_SNAPSHOT_INTRADAY_INTERVAL,
            auto_adjust=True,
            progress=False,
            threads=True,
        )
    except Exception:
        intraday_frame = pd.DataFrame()
    return daily_frame, intraday_frame


def fetch_yahoo_snapshot(producer: Any) -> dict[str, Any]:
    """Build combined global snapshot from Yahoo Finance, vnstock, and CoinGecko."""
    if non_commercial_feed_disabled():
        return {
            "as_of": _utc_now_iso(),
            "source": "disabled_commercial_mode",
            "data_interval": "1d",
            "items": [],
        }

    yahoo_instruments = [i for i in GLOBAL_MARKET_INSTRUMENTS if i.data_source == "yahoo"]
    daily_frame, intraday_frame = _download_yahoo_frames([i.yahoo_symbol for i in yahoo_instruments])

    items: list[dict[str, Any]] = []
    has_intraday = False
    for instrument in yahoo_instruments:
        daily_closes = _extract_close_series(daily_frame, instrument.yahoo_symbol) if not daily_frame.empty else pd.Series(dtype=float)
        intraday_closes = _extract_close_series(intraday_frame, instrument.yahoo_symbol) if not intraday_frame.empty else pd.Series(dtype=float)
        quote_series = intraday_closes if not intraday_closes.empty else daily_closes
        if quote_series.empty:
            continue
        has_intraday = has_intraday or not intraday_closes.empty
        exchange_timezone = _exchange_timezone(instrument)
        previous = _previous_close(daily_closes, quote_series, exchange_timezone)
        current = quote_series.iloc[-1]
        if finite_number(current) is None:
            continue
        change = float(current) - previous if previous is not None else None
        change_pct = change / abs(previous) * 100 if previous else None
        quote_frame = intraday_frame if not intraday_closes.empty else daily_frame
        highs = _extract_field_series(quote_frame, instrument.yahoo_symbol, "High") if not quote_frame.empty else pd.Series(dtype=float)
        lows = _extract_field_series(quote_frame, instrument.yahoo_symbol, "Low") if not quote_frame.empty else pd.Series(dtype=float)
        volumes = _extract_field_series(quote_frame, instrument.yahoo_symbol, "Volume") if not quote_frame.empty else pd.Series(dtype=float)
        if not intraday_closes.empty:
            highs = _same_exchange_day(highs, quote_series.index[-1], exchange_timezone)
            lows = _same_exchange_day(lows, quote_series.index[-1], exchange_timezone)
            volumes = _same_exchange_day(volumes, quote_series.index[-1], exchange_timezone)
        else:
            highs, lows, volumes = highs.tail(1), lows.tail(1), volumes.tail(1)
        items.append(
            {
                "symbol": instrument.symbol,
                "name": instrument.name,
                "yahoo_symbol": instrument.yahoo_symbol,
                "group": instrument.group,
                "price": round(float(current), 6),
                "change": round(change, 6) if change is not None else None,
                "change_pct": round(change_pct, 3) if change_pct is not None else None,
                "reference_price": previous,
                "reference_basis": "previous_daily_close" if previous is not None else "unknown",
                "exchange_timezone": exchange_timezone,
                "statistics_window": "exchange_day",
                "high_24h": round(float(highs.max()), 6) if not highs.empty else None,
                "low_24h": round(float(lows.min()), 6) if not lows.empty else None,
                "volume_24h": round(float(volumes.sum() if not intraday_closes.empty else volumes.iloc[-1]), 4) if not volumes.empty else None,
                "category": instrument.category,
                "unit": instrument.unit,
                "focus": instrument.focus,
                "source": "yahoo_finance",
                "data_interval": _SNAPSHOT_INTRADAY_INTERVAL if not intraday_closes.empty else "1d",
                "updated_at": _series_updated_at(quote_series),
                "fetched_at": _utc_now_iso(),
            }
        )

    items.extend(producer._fetch_vnstock_snapshot_items())
    crypto_items = producer._fetch_crypto_snapshot_items()
    if crypto_items:
        items = [item for item in items if item.get("group") != "crypto"]
        items.extend(crypto_items)
    return {
        "as_of": _utc_now_iso(),
        "source": "mixed",
        "data_interval": _SNAPSHOT_INTRADAY_INTERVAL if has_intraday else "1d",
        "items": items,
    }

