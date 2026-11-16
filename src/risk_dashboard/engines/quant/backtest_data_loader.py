from __future__ import annotations

import logging
from datetime import date, timedelta

import pandas as pd

from risk_dashboard.engines.quant.backtest_frames import (
    _close_to_df,
    _normalize_close_series,
    _ohlcv_frames_from_download,
    _resample_benchmark,
    _resample_close_frame,
    _resample_ohlcv_frames,
    _yf_symbol,
)
from risk_dashboard.engines.quant.backtest_validation import (
    _DEFAULT_BTC_SYMBOL,
    _download_interval_for,
    _normalize_interval,
)
from risk_dashboard.platform.security.commercial_guard import non_commercial_feed_disabled

logger = logging.getLogger(__name__)
_INTRADAY_INTERVALS = {"1m", "5m", "15m", "30m", "1h", "4h"}


def _require_yahoo_enabled() -> None:
    if non_commercial_feed_disabled():
        raise RuntimeError("Nguồn dữ liệu Yahoo Finance đang bị tắt ở chế độ thương mại.")


def fetch_vn_close_separate_benchmark(
    tickers: list[str],
    start: date,
    end: date,
    *,
    interval: str = "1d",
) -> tuple[pd.DataFrame, pd.Series | None]:
    """Download VN stock closes and optional ^VNINDEX benchmark series."""
    _require_yahoo_enabled()
    from risk_dashboard.data.yahoo_client import download_yahoo

    normalized_interval = _normalize_interval(interval)
    keep_time = normalized_interval in _INTRADAY_INTERVALS
    end_adj = end + timedelta(days=1)

    raw_stocks = download_yahoo(
        [_yf_symbol(t) for t in tickers],
        start=start,
        end=end_adj,
        interval=_download_interval_for(normalized_interval),
        auto_adjust=True,
        progress=False,
        threads=False,
    )
    stocks = _resample_close_frame(_close_to_df(raw_stocks, tickers, keep_time=keep_time), normalized_interval)
    bench_close = fetch_vn_benchmark_close(start, end, interval=normalized_interval)
    return stocks, bench_close


def fetch_vn_stocks_only(tickers: list[str], start: date, end: date, *, interval: str = "1d") -> pd.DataFrame:
    """Download VN stock close series without fetching the benchmark."""
    _require_yahoo_enabled()
    from risk_dashboard.data.yahoo_client import download_yahoo

    normalized_interval = _normalize_interval(interval)
    keep_time = normalized_interval in _INTRADAY_INTERVALS
    raw_stocks = download_yahoo(
        [_yf_symbol(t) for t in tickers],
        start=start,
        end=end + timedelta(days=1),
        interval=_download_interval_for(normalized_interval),
        auto_adjust=True,
        progress=False,
        threads=False,
    )
    return _resample_close_frame(_close_to_df(raw_stocks, tickers, keep_time=keep_time), normalized_interval)


def fetch_vn_ohlcv_only(
    tickers: list[str], start: date, end: date, *, interval: str = "1d"
) -> dict[str, pd.DataFrame]:
    """Download OHLCV once and keep valid symbols instead of failing the whole universe."""
    _require_yahoo_enabled()
    from risk_dashboard.data.yahoo_client import download_yahoo

    normalized_interval = _normalize_interval(interval)
    keep_time = normalized_interval in _INTRADAY_INTERVALS
    raw = download_yahoo(
        [_yf_symbol(ticker) for ticker in tickers],
        start=start,
        end=end + timedelta(days=1),
        interval=_download_interval_for(normalized_interval),
        auto_adjust=True,
        progress=False,
        threads=False,
    )
    frames: dict[str, pd.DataFrame] = {}
    for ticker in tickers:
        try:
            frames[ticker] = _ohlcv_frames_from_download(raw, [ticker], keep_time=keep_time)[ticker]
        except ValueError as exc:
            logger.warning("Bỏ qua OHLCV %s: %s", ticker, exc)
    if not frames:
        raise ValueError("Không có mã nào tải được dữ liệu OHLCV hợp lệ.")
    return _resample_ohlcv_frames(frames, normalized_interval)


def fetch_vn_benchmark_close(start: date, end: date, *, interval: str = "1d") -> pd.Series | None:
    """Download optional ^VNINDEX benchmark close series."""
    if non_commercial_feed_disabled():
        return None
    from risk_dashboard.data.yahoo_client import download_yahoo

    normalized_interval = _normalize_interval(interval)
    keep_time = normalized_interval in _INTRADAY_INTERVALS
    try:
        raw = download_yahoo(
            "^VNINDEX",
            start=start,
            end=end + timedelta(days=1),
            interval=_download_interval_for(normalized_interval),
            auto_adjust=True,
            progress=False,
            threads=False,
        )
        if raw is None or raw.empty or "Close" not in raw.columns:
            return None
        return _resample_benchmark(_normalize_close_series(raw["Close"], keep_time=keep_time), normalized_interval)
    except Exception as exc:
        logger.info("Benchmark ^VNINDEX không tải được: %s", exc)
        return None


def fetch_vn_ohlcv_with_regime_inputs(
    tickers: list[str],
    start: date,
    end: date,
    *,
    include_benchmark: bool,
    interval: str = "1d",
) -> tuple[dict[str, pd.DataFrame], pd.Series | None, pd.Series]:
    """Download VN OHLCV, optional benchmark, and BTC series for regime confirmation."""
    _require_yahoo_enabled()
    from risk_dashboard.data.yahoo_client import download_yahoo

    normalized_interval = _normalize_interval(interval)
    keep_time = normalized_interval in _INTRADAY_INTERVALS
    end_adj = end + timedelta(days=1)

    raw_stocks = download_yahoo(
        [_yf_symbol(t) for t in tickers],
        start=start,
        end=end_adj,
        interval=_download_interval_for(normalized_interval),
        auto_adjust=True,
        progress=False,
        threads=False,
    )
    stock_frames = _resample_ohlcv_frames(
        _ohlcv_frames_from_download(raw_stocks, tickers, keep_time=keep_time),
        normalized_interval,
    )
    bench_close = fetch_vn_benchmark_close(start, end, interval=normalized_interval) if include_benchmark else None

    raw_btc = download_yahoo(
        _DEFAULT_BTC_SYMBOL,
        start=start - timedelta(days=7),
        end=end_adj,
        interval=_download_interval_for(normalized_interval),
        auto_adjust=True,
        progress=False,
    )
    if raw_btc is None or raw_btc.empty or "Close" not in raw_btc.columns:
        raise ValueError("Không tải được dữ liệu BTC-USD để xác nhận tín hiệu chiến lược.")
    btc_close = _normalize_close_series(raw_btc["Close"], keep_time=keep_time)
    resampled_btc = _resample_benchmark(btc_close, normalized_interval)
    return stock_frames, bench_close, (resampled_btc if resampled_btc is not None else btc_close)

