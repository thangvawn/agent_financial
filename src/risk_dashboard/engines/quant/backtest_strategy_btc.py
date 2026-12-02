from __future__ import annotations

from typing import Any

import pandas as pd

from risk_dashboard.engines.quant.backtest_metrics import _summarize_equity_curve
from risk_dashboard.engines.quant.backtest_validation import _bars_per_year, _validate_strategy_config


def backtest_volume_btc_stoploss_strategy(
    stock_frames: dict[str, pd.DataFrame],
    weights: dict[str, float],
    initial_capital: float,
    *,
    btc_close: pd.Series,
    benchmark_close: pd.Series | None,
    config: dict[str, float],
    interval: str = "1d",
) -> dict[str, Any]:
    """Run volume-spike + BTC risk-on confirmation strategy with next-bar open entry and stop-loss."""
    _validate_strategy_config(config)

    per_ticker_equity: dict[str, pd.Series] = {}
    trades: list[dict[str, Any]] = []

    for ticker, frame in stock_frames.items():
        df = frame.copy().sort_index()
        if len(df) < 5:
            raise ValueError(f"Không đủ OHLCV cho {ticker} để chạy chiến lược.")

        btc_ret_pct = btc_close.reindex(df.index).ffill().pct_change() * 100.0
        vol_multiple = df["volume"] / df["volume"].shift(1)

        cash = float(initial_capital) * float(weights[ticker])
        shares = 0.0
        in_position = False
        entry_price = 0.0
        entry_date: pd.Timestamp | None = None
        stop_price = 0.0
        pending_signal: dict[str, float] | None = None
        active_signal_meta: dict[str, float] | None = None
        equity_points: list[tuple[pd.Timestamp, float]] = []

        for i, (dt, row) in enumerate(df.iterrows()):
            if pending_signal and not in_position:
                buy_price = float(row["open"])
                if buy_price > 0:
                    active_signal_meta = pending_signal
                    shares = cash / buy_price
                    cash = 0.0
                    in_position = True
                    entry_price = buy_price
                    entry_date = pd.Timestamp(dt)
                    stop_price = entry_price * (1.0 - config["stop_loss_pct"] / 100.0)
                    pending_signal = None

            exit_reason: str | None = None
            exit_price: float | None = None
            if in_position:
                low = float(row["low"])
                close_price = float(row["close"])
                if low <= stop_price:
                    exit_reason = "stop_loss"
                    exit_price = min(float(row["open"]), stop_price)
                elif i == len(df) - 1:
                    exit_reason = "end_of_test"
                    exit_price = close_price

                if exit_reason and exit_price is not None and entry_date is not None:
                    cash = shares * exit_price
                    trades.append(
                        {
                            "ticker": ticker,
                            "entry_date": str(entry_date.date()),
                            "entry_price": round(float(entry_price), 4),
                            "exit_date": str(pd.Timestamp(dt).date()),
                            "exit_price": round(float(exit_price), 4),
                            "return_pct": round((float(exit_price) / float(entry_price) - 1.0) * 100.0, 3),
                            "exit_reason": exit_reason,
                            "holding_days": int((pd.Timestamp(dt) - entry_date).days),
                            "signal_volume_multiple": (
                                round(float(active_signal_meta["signal_volume_multiple"]), 3)
                                if active_signal_meta and "signal_volume_multiple" in active_signal_meta
                                else None
                            ),
                            "signal_btc_change_pct": (
                                round(float(active_signal_meta["signal_btc_change_pct"]), 3)
                                if active_signal_meta and "signal_btc_change_pct" in active_signal_meta
                                else None
                            ),
                        }
                    )
                    shares = 0.0
                    in_position = False
                    entry_price = 0.0
                    stop_price = 0.0
                    entry_date = None
                    active_signal_meta = None

            signal_today = (
                not in_position
                and pending_signal is None
                and i < len(df) - 1
                and pd.notna(vol_multiple.iloc[i])
                and pd.notna(btc_ret_pct.iloc[i])
                and float(vol_multiple.iloc[i]) >= config["volume_spike_multiplier"]
                and float(btc_ret_pct.iloc[i]) >= config["btc_daily_change_min_pct"]
            )
            if signal_today:
                pending_signal = {
                    "signal_volume_multiple": float(vol_multiple.iloc[i]),
                    "signal_btc_change_pct": float(btc_ret_pct.iloc[i]),
                }

            equity_value = cash if not in_position else shares * float(row["close"])
            equity_points.append((pd.Timestamp(dt), float(equity_value)))

        per_ticker_equity[ticker] = pd.Series(
            [value for _, value in equity_points],
            index=[idx for idx, _ in equity_points],
            name=ticker,
        )

    if not per_ticker_equity:
        raise ValueError("Không có chuỗi vốn nào được tạo từ chiến lược.")

    equity_df = pd.concat(per_ticker_equity.values(), axis=1).sort_index().ffill().fillna(0.0)
    summary = _summarize_equity_curve(
        equity_df.sum(axis=1),
        initial_capital=float(initial_capital),
        benchmark_close=benchmark_close,
        warnings=[],
        periods_per_year=_bars_per_year(interval),
    )

    hhi = float(sum(float(weights[k]) ** 2 for k in weights))
    total_trades = len(trades)
    win_rate = sum(1 for t in trades if float(t["return_pct"]) > 0) / total_trades * 100.0 if total_trades else None
    avg_holding = sum(int(t["holding_days"]) for t in trades) / total_trades if total_trades else None
    exposure_days = sum(int(t["holding_days"]) for t in trades)

    summary["metrics"]["concentration_herfindahl"] = round(hhi, 4)
    summary["strategy"] = {
        "enabled": True,
        "name": "volume_spike_btc_confirm_stop_loss",
        "config": {
            "volume_spike_multiplier": round(config["volume_spike_multiplier"], 4),
            "btc_daily_change_min_pct": round(config["btc_daily_change_min_pct"], 4),
            "stop_loss_pct": round(config["stop_loss_pct"], 4),
        },
        "metrics": {
            "trade_count": total_trades,
            "win_rate_pct": round(win_rate, 2) if win_rate is not None else None,
            "avg_holding_days": round(avg_holding, 2) if avg_holding is not None else None,
            "exposure_days_sum": int(exposure_days),
        },
        "trades": trades,
    }
    return summary

