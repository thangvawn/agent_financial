from __future__ import annotations

from datetime import date
from typing import Any

import pandas as pd

from risk_dashboard.engines.quant.backtest_data_loader import (
    fetch_vn_benchmark_close,
    fetch_vn_close_separate_benchmark,
    fetch_vn_ohlcv_only,
    fetch_vn_ohlcv_with_regime_inputs,
    fetch_vn_stocks_only,
)
from risk_dashboard.engines.quant.backtest_metrics import compute_buy_and_hold
from risk_dashboard.engines.quant.backtest_strategy_btc import backtest_volume_btc_stoploss_strategy
from risk_dashboard.engines.quant.backtest_strategy_sma import backtest_sma_trend_strategy
from risk_dashboard.engines.quant.backtest_validation import (
    _bars_per_year,
    _clean_strategy_config,
    _normalize_interval,
    _validate_interval_date_range,
    normalize_weights,
    parse_ticker_list,
    validate_date_range,
)


def run_vn_portfolio_backtest(
    tickers: list[str],
    start: date,
    end: date,
    initial_capital: float,
    *,
    equal_weight: bool = True,
    weights: dict[str, float] | None = None,
    include_benchmark: bool = True,
    strategy: dict[str, Any] | None = None,
    interval: str = "1d",
) -> dict[str, Any]:
    """Download public market prices and run portfolio backtest."""
    validate_date_range(start, end)
    normalized_interval = _normalize_interval(interval)
    _validate_interval_date_range(start, end, normalized_interval)
    tix = parse_ticker_list(tickers)
    requested_tickers = list(tix)
    w = normalize_weights(tix, equal_weight=equal_weight, weights=weights)
    strategy_cfg = dict(strategy or {})

    if strategy_cfg and strategy_cfg.get("mode") == "sma_trend":
        stock_frames = fetch_vn_ohlcv_only(tix, start, end, interval=normalized_interval)
        stocks = pd.DataFrame({ticker: frame["close"] for ticker, frame in stock_frames.items()})
        bench_raw = fetch_vn_benchmark_close(start, end, interval=normalized_interval) if include_benchmark else None
        available = [t for t in tix if t in stock_frames and t in stocks.columns and not stocks[t].dropna().empty]
        if not available:
            raise ValueError("Không có mã nào đủ dữ liệu để chạy chiến lược SMA.")
        missing = [t for t in tix if t not in available]
        stocks = stocks[available]
        w = normalize_weights(available, equal_weight=True, weights=None)
        tix = available
        result = backtest_sma_trend_strategy(
            stocks,
            w,
            initial_capital,
            benchmark_close=bench_raw if include_benchmark else None,
            sma_window=int(strategy_cfg.get("sma_window", 20)),
            interval=normalized_interval,
            ohlcv_frames={ticker: stock_frames[ticker] for ticker in available},
        )
        if missing:
            result["warnings"].append("Đã bỏ qua mã không tải được dữ liệu: " + ", ".join(missing) + ".")
    elif strategy_cfg:
        stock_frames, bench_raw, btc_close = fetch_vn_ohlcv_with_regime_inputs(
            tix, start, end, include_benchmark=include_benchmark, interval=normalized_interval
        )
        result = backtest_volume_btc_stoploss_strategy(
            stock_frames,
            w,
            initial_capital,
            btc_close=btc_close,
            benchmark_close=bench_raw if include_benchmark else None,
            config=_clean_strategy_config(strategy_cfg),
            interval=normalized_interval,
        )
    else:
        if include_benchmark:
            stocks, bench_raw = fetch_vn_close_separate_benchmark(tix, start, end, interval=normalized_interval)
        else:
            stocks = fetch_vn_stocks_only(tix, start, end, interval=normalized_interval)
            bench_raw = None

        available = [t for t in tix if t in stocks.columns and not stocks[t].dropna().empty]
        if not available:
            raise ValueError("Không có mã nào đủ dữ liệu để chạy backtest.")
        missing = [t for t in tix if t not in available]
        if missing:
            stocks = stocks[available]
            w = normalize_weights(
                available,
                equal_weight=equal_weight,
                weights=None if equal_weight else {t: w[t] for t in available},
            )
            tix = available

        result = compute_buy_and_hold(
            stocks,
            w,
            initial_capital,
            benchmark_close=bench_raw if include_benchmark else None,
            periods_per_year=_bars_per_year(normalized_interval),
        )
        if missing:
            result["warnings"].append("Đã bỏ qua mã không tải được dữ liệu: " + ", ".join(missing) + ".")

    payload: dict[str, Any] = {
        "tickers": tix,
        "requested_tickers": requested_tickers,
        "data_coverage": {
            "requested": len(requested_tickers),
            "loaded": len(tix),
            "missing": [ticker for ticker in requested_tickers if ticker not in tix],
        },
        "interval": normalized_interval,
        "weights": {k: round(v, 6) for k, v in w.items()},
        "start_date": start.isoformat(),
        "end_date": end.isoformat(),
        "initial_capital": float(initial_capital),
        "metrics": result["metrics"],
        "series": result["series"],
        "monthly_returns": result.get("monthly_returns", []),
        "ath_segments": result.get("ath_segments", []),
        "benchmark_label": f"VN-Index (^VNINDEX), cùng vốn ban đầu ({normalized_interval})" if include_benchmark else None,
        "warnings": result["warnings"],
        "source": f"yfinance (auto_adjust, {normalized_interval})",
    }
    if result.get("strategy"):
        payload["strategy"] = result["strategy"]
    if result.get("portfolio_snapshot"):
        payload["portfolio_snapshot"] = result["portfolio_snapshot"]
    return payload

