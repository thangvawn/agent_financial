from __future__ import annotations

import logging

import pandas as pd

logger = logging.getLogger(__name__)


def _yf_symbol(ticker: str) -> str:
    return f"{ticker.upper()}.VN"


def _normalize_index(index: pd.Index, *, keep_time: bool) -> pd.DatetimeIndex:
    normalized = pd.to_datetime(index)
    if hasattr(normalized, "tz") and normalized.tz is not None:
        normalized = normalized.tz_localize(None)
    return normalized if keep_time else normalized.normalize()


def _normalize_ohlcv_frame(raw: pd.DataFrame, *, keep_time: bool = False) -> pd.DataFrame:
    if raw is None or raw.empty:
        return pd.DataFrame()

    df = raw.rename(columns=lambda c: str(c).lower())
    needed = ("open", "high", "low", "close", "volume")
    if any(col not in df.columns for col in needed):
        return pd.DataFrame()

    out = df[list(needed)].copy()
    out.index = _normalize_index(out.index, keep_time=keep_time)
    out = out[~out.index.duplicated(keep="last")].sort_index()
    for col in needed:
        out[col] = pd.to_numeric(out[col], errors="coerce")
    return out.dropna(how="any")


def _ohlcv_frames_from_download(
    raw: pd.DataFrame,
    symbols_plain: list[str],
    *,
    keep_time: bool = False,
) -> dict[str, pd.DataFrame]:
    if raw is None or raw.empty:
        raise ValueError("Không có dữ liệu OHLCV.")

    if isinstance(raw.columns, pd.MultiIndex):
        out: dict[str, pd.DataFrame] = {}
        for ticker in symbols_plain:
            symbol = _yf_symbol(ticker)
            cols: dict[str, pd.Series] = {}
            for field in ("Open", "High", "Low", "Close", "Volume"):
                key = (field, symbol)
                if key not in raw.columns:
                    raise ValueError(f"Thiếu dữ liệu {field} cho {ticker} ({symbol}).")
                cols[field.lower()] = raw[key]
            frame = _normalize_ohlcv_frame(pd.DataFrame(cols), keep_time=keep_time)
            if frame.empty:
                raise ValueError(f"Không chuẩn hóa được OHLCV cho {ticker}.")
            out[ticker] = frame
        return out

    ticker = symbols_plain[0]
    frame = _normalize_ohlcv_frame(raw, keep_time=keep_time)
    if frame.empty:
        raise ValueError(f"Không chuẩn hóa được OHLCV cho {ticker}.")
    return {ticker: frame}


def _close_to_df(raw: pd.DataFrame, symbols_plain: list[str], *, keep_time: bool = False) -> pd.DataFrame:
    """Normalize yfinance output into DataFrame with plain ticker columns."""
    if raw is None or raw.empty:
        raise ValueError("Không có dữ liệu giá.")
    if "Close" not in raw.columns:
        raise ValueError("Thiếu cột Close trong dữ liệu giá.")

    close = raw["Close"]
    if isinstance(close, pd.Series):
        single = close.to_frame(name=symbols_plain[0])
        single.index = _normalize_index(single.index, keep_time=keep_time)
        return single[~single.index.duplicated(keep="last")].sort_index()

    out = pd.DataFrame()
    for t in symbols_plain:
        col = _yf_symbol(t)
        if col not in close.columns:
            logger.warning("Bỏ qua %s: yfinance không trả cột %s.", t, col)
            continue
        values = pd.to_numeric(close[col], errors="coerce")
        if values.dropna().empty:
            logger.warning("Bỏ qua %s: chuỗi giá trả về rỗng.", t)
            continue
        out[t] = values
    if out.empty:
        raise ValueError("Không có mã nào tải được dữ liệu giá hợp lệ.")
    out.index = _normalize_index(out.index, keep_time=keep_time)
    return out[~out.index.duplicated(keep="last")].sort_index()


def _normalize_close_series(series: pd.Series | pd.DataFrame, *, keep_time: bool) -> pd.Series:
    close = series.squeeze()
    if isinstance(close, pd.DataFrame):
        close = close.iloc[:, 0]
    close.index = _normalize_index(close.index, keep_time=keep_time)
    close = pd.to_numeric(close, errors="coerce").dropna().sort_index()
    return close[~close.index.duplicated(keep="last")]


def _resample_close_frame(close: pd.DataFrame, interval: str) -> pd.DataFrame:
    if interval == "4h":
        aggregated = close.resample("4h").last().dropna(how="all")
    elif interval == "1y":
        aggregated = close.resample("YE").last().dropna(how="all")
    else:
        return close
    return aggregated.dropna(how="any")


def _resample_ohlcv_frames(frames: dict[str, pd.DataFrame], interval: str) -> dict[str, pd.DataFrame]:
    if interval not in {"4h", "1y"}:
        return frames
    out: dict[str, pd.DataFrame] = {}
    rule = "4h" if interval == "4h" else "YE"
    agg = {"open": "first", "high": "max", "low": "min", "close": "last", "volume": "sum"}
    for ticker, frame in frames.items():
        grouped = frame.resample(rule).agg(agg).dropna(how="any")
        if grouped.empty:
            raise ValueError(f"Không đủ dữ liệu intraday để gộp {interval} cho {ticker}.")
        out[ticker] = grouped
    return out


def _resample_benchmark(close: pd.Series | None, interval: str) -> pd.Series | None:
    if close is None or close.empty or interval not in {"4h", "1y"}:
        return close
    aggregated = close.resample("4h" if interval == "4h" else "YE").last().dropna()
    return aggregated if not aggregated.empty else None

