from __future__ import annotations

import pandas as pd

from risk_dashboard.modules.data_hub.application.quote_quality import finite_number


def _merge_snapshot(cached, live, refreshed_groups=None):
    """Merge live market snapshot items into cached payload while tracking stale failures."""
    refreshed_groups = refreshed_groups or {"indices", "fx", "commodities", "crypto"}
    previous = {
        row["symbol"]: {**row, "fetched_at": row.get("fetched_at") or cached.get("as_of")}
        for row in cached.get("items", [])
        if row.get("symbol")
    }
    received = set()
    for row in live.get("items", []):
        symbol = row.get("symbol")
        if not symbol or finite_number(row.get("price")) is None:
            continue
        received.add(symbol)
        previous[symbol] = {
            **row,
            "fetched_at": row.get("fetched_at") or live.get("as_of"),
            "refresh_failed": False,
        }
    for symbol, row in previous.items():
        if symbol not in received and row.get("group") in refreshed_groups:
            previous[symbol] = {**row, "refresh_failed": True}
    return {**cached, **live, "items": list(previous.values())}


def _exchange_timezone(instrument):
    """Return cached Yahoo exchange timezone or New York default for commodity futures."""
    try:
        import yfinance as yf

        value = yf.cache.get_tz_cache().lookup(instrument.yahoo_symbol)
        if value:
            return value
    except Exception:
        pass
    return "America/New_York" if instrument.group == "commodities" else None


def _same_exchange_day(series, quote_at, exchange_timezone):
    if series.empty or not exchange_timezone:
        return pd.Series(dtype=float)
    try:
        target = pd.Timestamp(quote_at)
        target = target.tz_convert(exchange_timezone) if target.tzinfo else target
        dates = pd.DatetimeIndex(series.index)
        if dates.tz is not None:
            dates = dates.tz_convert(exchange_timezone)
        return series[dates.date == target.date()]
    except (TypeError, ValueError, KeyError):
        return pd.Series(dtype=float)


def _extract_close_series(frame: pd.DataFrame, yahoo_symbol: str) -> pd.Series:
    if frame is None or frame.empty:
        return pd.Series(dtype=float)
    try:
        if isinstance(frame.columns, pd.MultiIndex):
            if ("Close", yahoo_symbol) in frame.columns:
                series = frame[("Close", yahoo_symbol)]
            elif (yahoo_symbol, "Close") in frame.columns:
                series = frame[(yahoo_symbol, "Close")]
            else:
                return pd.Series(dtype=float)
        elif "Close" in frame.columns:
            series = frame["Close"]
        else:
            return pd.Series(dtype=float)
        return pd.to_numeric(series, errors="coerce").dropna()
    except Exception:
        return pd.Series(dtype=float)


def _previous_close(daily_closes: pd.Series, quote_series: pd.Series, exchange_timezone=None):
    """Choose the prior session close for an intraday quote in exchange timezone."""
    if daily_closes.empty or quote_series.empty:
        return None
    try:
        latest = pd.Timestamp(quote_series.index[-1])
        if latest.tzinfo is not None:
            if not exchange_timezone:
                return None
            latest = latest.tz_convert(exchange_timezone)
        daily_dates = pd.DatetimeIndex(daily_closes.index)
        if daily_dates.tz is not None:
            daily_dates = daily_dates.tz_convert(exchange_timezone or "UTC")
        prior = daily_closes[daily_dates.date < latest.date()]
        return finite_number(prior.iloc[-1]) if not prior.empty else None
    except (TypeError, ValueError, IndexError, KeyError):
        return None


def _extract_field_series(frame: pd.DataFrame, yahoo_symbol: str, field: str) -> pd.Series:
    if frame is None or frame.empty:
        return pd.Series(dtype=float)
    try:
        if isinstance(frame.columns, pd.MultiIndex):
            if (field, yahoo_symbol) in frame.columns:
                series = frame[(field, yahoo_symbol)]
            elif (yahoo_symbol, field) in frame.columns:
                series = frame[(yahoo_symbol, field)]
            else:
                return pd.Series(dtype=float)
        elif field in frame.columns:
            series = frame[field]
        else:
            return pd.Series(dtype=float)
        series = pd.to_numeric(series, errors="coerce")
        series.index = pd.to_datetime(series.index)
        return series.dropna().sort_index()
    except Exception:
        return pd.Series(dtype=float)


def _extract_ohlcv_frame(frame: pd.DataFrame, yahoo_symbol: str) -> pd.DataFrame:
    if frame is None or frame.empty:
        return pd.DataFrame()
    data = {}
    for field in ("Open", "High", "Low", "Close", "Volume"):
        series = _extract_field_series(frame, yahoo_symbol, field)
        if series.empty and field != "Volume":
            return pd.DataFrame()
        data[field.lower()] = series
    out = pd.DataFrame(data).dropna(subset=["open", "high", "low", "close"]).sort_index()
    return out[~out.index.duplicated(keep="last")]

