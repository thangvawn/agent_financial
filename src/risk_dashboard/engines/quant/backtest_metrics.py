from __future__ import annotations

from typing import Any

import numpy as np
import pandas as pd

from risk_dashboard.engines.quant.analytics import (
    compute_beta,
    historical_cvar,
    historical_var,
    information_ratio,
    sharpe_ratio,
    sortino_ratio,
)
from risk_dashboard.engines.quant.backtest_series import (
    _to_ts,
    ath_interval_segments,
    equity_drawdown_series,
    monthly_equity_returns,
)
from risk_dashboard.engines.quant.backtest_validation import (
    _MIN_DAYS_BENCHMARK_RELATIVE,
    _MIN_DAYS_VAR,
    _ROLLING_VOL_WINDOW,
    RISK_FREE_ANNUAL,
)


def compute_buy_and_hold(
    close: pd.DataFrame,
    weights: dict[str, float],
    initial_capital: float,
    *,
    benchmark_close: pd.Series | None = None,
    periods_per_year: int = 252,
) -> dict[str, Any]:
    """Compute buy-and-hold portfolio equity curve, drawdown, and risk metrics."""
    if close.shape[1] < 1:
        raise ValueError("Bảng giá rỗng.")

    ordered = [c for c in close.columns if c in weights]
    if len(ordered) != len(weights):
        raise ValueError("Cột giá và trọng số không khớp.")

    sub = close[ordered].copy().sort_index().ffill().dropna(how="any")
    if len(sub) < 20:
        raise ValueError("Không đủ ngày giao dịch sau khi căn chỉnh (cần >= 20).")

    daily_ret = sub.pct_change().dropna()
    if daily_ret.empty:
        raise ValueError("Không tính được lợi suất ngày.")

    w = np.array([weights[c] for c in ordered])
    port_ret = pd.Series((daily_ret.values * w).sum(axis=1), index=daily_ret.index)
    equity_curve = float(initial_capital) * (1.0 + port_ret).cumprod()

    summary = _summarize_equity_curve(
        equity_curve,
        initial_capital=float(initial_capital),
        benchmark_close=benchmark_close,
        warnings=[],
        periods_per_year=periods_per_year,
    )
    summary["metrics"]["concentration_herfindahl"] = round(sum(float(weights[k]) ** 2 for k in weights), 4)
    return summary


def _summarize_equity_curve(
    equity_curve: pd.Series,
    *,
    initial_capital: float,
    benchmark_close: pd.Series | None = None,
    warnings: list[str] | None = None,
    periods_per_year: int = 252,
) -> dict[str, Any]:
    warnings = list(warnings or [])
    equity_curve = equity_curve.sort_index().dropna()
    if len(equity_curve) < 2:
        raise ValueError("Không đủ dữ liệu đường vốn để tính metrics.")

    port_ret = equity_curve.pct_change().dropna()
    if port_ret.empty:
        raise ValueError("Không tính được lợi suất ngày từ đường vốn.")

    peak = equity_curve.cummax()
    dd = (equity_curve / peak - 1.0) * 100.0
    max_dd_pct = float(dd.min()) if len(dd) else 0.0
    total_return_pct = float((equity_curve.iloc[-1] / float(initial_capital) - 1.0) * 100.0)
    n_days = int(len(equity_curve))
    years = n_days / float(periods_per_year or 252)
    cagr_pct = (
        float((equity_curve.iloc[-1] / float(initial_capital)) ** (1.0 / years) - 1.0) * 100.0
        if years > 0 and float(initial_capital) > 0
        else float("nan")
    )
    vol_pct = float(port_ret.std() * np.sqrt(periods_per_year or 252) * 100.0) if port_ret.std() > 0 else float("nan")
    sharpe = sharpe_ratio(port_ret, RISK_FREE_ANNUAL)
    sortino = sortino_ratio(port_ret, RISK_FREE_ANNUAL)

    var_95_pct: float | None = None
    cvar_95_pct: float | None = None
    if len(port_ret) >= _MIN_DAYS_VAR:
        v = historical_var(port_ret, 0.95)
        cv = historical_cvar(port_ret, 0.95)
        if np.isfinite(v):
            var_95_pct = round(float(v) * 100.0, 4)
        if np.isfinite(cv):
            cvar_95_pct = round(float(cv) * 100.0, 4)

    roll = port_ret.rolling(_ROLLING_VOL_WINDOW).std() * np.sqrt(periods_per_year or 252) * 100.0
    rolling_vol_annual_pct = [
        {"time": _to_ts(idx), "value": round(float(v), 2)} for idx, v in roll.items() if np.isfinite(v)
    ]
    series_port = [{"time": _to_ts(idx), "value": round(float(v), 2)} for idx, v in equity_curve.items()]

    bench_series: list[dict[str, float]] | None = None
    if benchmark_close is not None and not benchmark_close.empty:
        bench = benchmark_close.reindex(equity_curve.index).ffill().dropna()
        common = bench.index.intersection(equity_curve.index)
        if len(common) >= 20:
            bench = bench.loc[common]
            first_b = float(bench.iloc[0])
            if first_b > 0:
                bench_equity = (float(initial_capital) / first_b) * bench
                bench_series = [{"time": _to_ts(idx), "value": round(float(v), 2)} for idx, v in bench_equity.items()]
            else:
                warnings.append("VN-Index có giá không hợp lệ tại ngày đầu, bỏ benchmark.")
        else:
            warnings.append("Không đủ ngày chung với VN-Index để vẽ benchmark.")

    alpha_annual_pct: float | None = None
    beta_vs_benchmark: float | None = None
    tracking_error_annual_pct: float | None = None
    information_ratio_vs_bench: float | None = None
    if benchmark_close is not None and not benchmark_close.empty:
        bench_aligned = benchmark_close.reindex(port_ret.index).ffill()
        aligned = pd.DataFrame({"p": port_ret, "b": bench_aligned.pct_change()}).dropna()
        if len(aligned) >= _MIN_DAYS_BENCHMARK_RELATIVE:
            b = compute_beta(aligned["p"], aligned["b"])
            if np.isfinite(b):
                beta_vs_benchmark = round(float(b), 4)
                rf_d = RISK_FREE_ANNUAL / 252.0
                alpha_d = aligned["p"].mean() - rf_d - float(b) * (aligned["b"].mean() - rf_d)
                alpha_annual_pct = round(float(alpha_d * 252 * 100.0), 4)
            active = aligned["p"] - aligned["b"]
            if len(active) > 1 and active.std() and active.std() > 0:
                tracking_error_annual_pct = round(float(active.std() * np.sqrt(252) * 100.0), 4)
            ir = information_ratio(aligned["p"], aligned["b"])
            if np.isfinite(ir):
                information_ratio_vs_bench = float(ir)

    return {
        "metrics": {
            "total_return_pct": round(total_return_pct, 2),
            "cagr_pct": round(cagr_pct, 2) if np.isfinite(cagr_pct) else None,
            "volatility_annual_pct": round(vol_pct, 2) if np.isfinite(vol_pct) else None,
            "max_drawdown_pct": round(max_dd_pct, 2),
            "sharpe": sharpe if np.isfinite(sharpe) else None,
            "sortino": sortino if np.isfinite(sortino) else None,
            "risk_free_annual_pct": round(RISK_FREE_ANNUAL * 100.0, 2),
            "var_95_daily_pct": var_95_pct,
            "cvar_95_daily_pct": cvar_95_pct,
            "alpha_annual_pct_jensen": alpha_annual_pct,
            "beta_vs_benchmark": beta_vs_benchmark,
            "tracking_error_annual_pct": tracking_error_annual_pct,
            "information_ratio_vs_benchmark": information_ratio_vs_bench,
            "trading_days": n_days,
            "first_date": str(equity_curve.index[0].date()),
            "last_date": str(equity_curve.index[-1].date()),
        },
        "series": {
            "portfolio": series_port,
            "benchmark": bench_series,
            "drawdown_pct": equity_drawdown_series(equity_curve),
            "rolling_vol_annual_pct": rolling_vol_annual_pct,
        },
        "monthly_returns": monthly_equity_returns(equity_curve),
        "ath_segments": ath_interval_segments(equity_curve),
        "warnings": warnings,
    }

