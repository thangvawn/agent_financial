from __future__ import annotations

from typing import Any

import pandas as pd

from risk_dashboard.engines.quant.backtest_metrics import _summarize_equity_curve
from risk_dashboard.engines.quant.backtest_series import _to_ts
from risk_dashboard.engines.quant.backtest_validation import _bars_per_year


def backtest_sma_trend_strategy(
    close: pd.DataFrame,
    weights: dict[str, float],
    initial_capital: float,
    *,
    benchmark_close: pd.Series | None,
    sma_window: int = 20,
    interval: str = "1d",
    ohlcv_frames: dict[str, pd.DataFrame] | None = None,
) -> dict[str, Any]:
    """Long-only SMA strategy with next-bar execution and an auditable trade ledger."""
    if not 2 <= int(sma_window) <= 250:
        raise ValueError("sma_window phải nằm trong [2, 250].")

    frames: list[pd.Series] = []
    trades: list[dict[str, Any]] = []
    instrument_series: dict[str, list[dict[str, Any]]] = {}
    sleeves: list[dict[str, Any]] = []
    open_positions: list[dict[str, Any]] = []

    for ticker in weights:
        prices = pd.to_numeric(close[ticker], errors="coerce").sort_index().ffill().dropna()
        if len(prices) < sma_window + 3:
            raise ValueError(f"Không đủ dữ liệu cho {ticker} để tính SMA{sma_window}.")
        moving_average = prices.rolling(sma_window).mean()
        desired_position = (prices > moving_average).shift(1).astype("boolean").fillna(False).astype(bool)
        sleeve_capital = float(initial_capital) * float(weights[ticker])
        cash = sleeve_capital
        shares = 0.0
        entry_price: float | None = None
        entry_date: pd.Timestamp | None = None
        equity: list[float] = []

        for dt, price_value in prices.items():
            price = float(price_value)
            should_hold = bool(desired_position.loc[dt])
            if should_hold and shares == 0.0 and price > 0:
                shares = cash / price
                cash = 0.0
                entry_price = price
                entry_date = pd.Timestamp(dt)
            elif not should_hold and shares > 0.0 and entry_price is not None and entry_date is not None:
                cash = shares * price
                trades.append(
                    {
                        "ticker": ticker,
                        "entry_date": str(entry_date.date()),
                        "entry_price": round(entry_price, 4),
                        "exit_date": str(pd.Timestamp(dt).date()),
                        "exit_price": round(price, 4),
                        "return_pct": round((price / entry_price - 1.0) * 100.0, 3),
                        "exit_reason": f"close_below_sma_{sma_window}",
                        "holding_days": int((pd.Timestamp(dt) - entry_date).days),
                    }
                )
                shares = 0.0
                entry_price = None
                entry_date = None
            equity.append(cash if shares == 0.0 else shares * price)

        frames.append(pd.Series(equity, index=prices.index, name=ticker))
        ohlcv = (ohlcv_frames or {}).get(ticker)
        if ohlcv is not None:
            ohlcv = ohlcv.reindex(prices.index).ffill()
        instrument_series[ticker] = [
            {
                "time": _to_ts(pd.Timestamp(dt)),
                "open": round(float(row["open"]), 4) if (row := (ohlcv.loc[dt] if ohlcv is not None and dt in ohlcv.index else None)) is not None and pd.notna(row["open"]) else round(float(value), 4),
                "high": round(float(row["high"]), 4) if row is not None and pd.notna(row["high"]) else round(float(value), 4),
                "low": round(float(row["low"]), 4) if row is not None and pd.notna(row["low"]) else round(float(value), 4),
                "close": round(float(value), 4),
                "sma": round(float(moving_average.loc[dt]), 4) if pd.notna(moving_average.loc[dt]) else None,
            }
            for dt, value in prices.items()
        ]
        last_price = float(prices.iloc[-1])
        market_value = float(shares * last_price)
        sleeve_value = float(cash + market_value)
        sleeve = {
            "ticker": ticker,
            "status": "open" if shares > 0 else "cash",
            "weight_pct": round(float(weights[ticker]) * 100.0, 2),
            "initial_value": round(sleeve_capital, 2),
            "cash": round(float(cash), 2),
            "market_value": round(market_value, 2),
            "current_value": round(sleeve_value, 2),
            "total_pnl": round(sleeve_value - sleeve_capital, 2),
            "total_return_pct": round((sleeve_value / sleeve_capital - 1.0) * 100.0, 3),
            "last_price": round(last_price, 4),
            "shares": round(float(shares), 6),
        }
        if shares > 0 and entry_price is not None and entry_date is not None:
            position = {
                "ticker": ticker,
                "entry_date": str(entry_date.date()),
                "entry_price": round(entry_price, 4),
                "last_price": round(last_price, 4),
                "shares": round(float(shares), 6),
                "market_value": round(market_value, 2),
                "unrealized_pnl": round((last_price - entry_price) * shares, 2),
                "unrealized_return_pct": round((last_price / entry_price - 1.0) * 100.0, 3),
            }
            open_positions.append(position)
            sleeve["open_position"] = position
        sleeves.append(sleeve)

    total_equity = pd.concat(frames, axis=1).sort_index().ffill().fillna(0.0).sum(axis=1)
    summary = _summarize_equity_curve(
        total_equity,
        initial_capital=float(initial_capital),
        benchmark_close=benchmark_close,
        warnings=[],
        periods_per_year=_bars_per_year(interval),
    )
    wins = sum(1 for trade in trades if float(trade["return_pct"]) > 0)
    summary["metrics"]["concentration_herfindahl"] = round(sum(float(v) ** 2 for v in weights.values()), 4)
    summary["strategy"] = {
        "enabled": True,
        "name": "sma_trend",
        "config": {"sma_window": int(sma_window), "execution": "next_bar_close"},
        "metrics": {
            "trade_count": len(trades),
            "win_rate_pct": round(wins / len(trades) * 100.0, 2) if trades else None,
            "avg_holding_days": round(sum(int(i["holding_days"]) for i in trades) / len(trades), 2) if trades else None,
        },
        "trades": trades,
        "open_positions": open_positions,
    }
    summary["series"]["instruments"] = instrument_series
    final_value = float(total_equity.iloc[-1])
    summary["portfolio_snapshot"] = {
        "as_of": str(pd.Timestamp(total_equity.index[-1]).date()),
        "initial_capital": round(float(initial_capital), 2),
        "total_value": round(final_value, 2),
        "cash": round(sum(float(item["cash"]) for item in sleeves), 2),
        "market_value": round(sum(float(item["market_value"]) for item in sleeves), 2),
        "total_pnl": round(final_value - float(initial_capital), 2),
        "total_return_pct": round((final_value / float(initial_capital) - 1.0) * 100.0, 3),
        "open_position_count": len(open_positions),
        "sleeves": sleeves,
    }
    return summary

