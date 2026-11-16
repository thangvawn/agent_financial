from __future__ import annotations

from typing import Any

import pandas as pd


def _to_ts(idx: pd.Timestamp) -> int:
    ts = pd.Timestamp(idx)
    if ts.tzinfo is None:
        ts = ts.tz_localize("UTC")
    return int(ts.timestamp())


def equity_drawdown_series(equity: pd.Series) -> list[dict[str, Any]]:
    """Compute running drawdown % series relative to cumulative peak."""
    peak = equity.cummax()
    dd = (equity / peak - 1.0) * 100.0
    return [{"time": _to_ts(idx), "value": round(float(v), 2)} for idx, v in dd.items()]


def monthly_equity_returns(equity: pd.Series) -> list[dict[str, Any]]:
    """Compute monthly returns (month-end vs prior month-end or initial equity)."""
    if equity.empty:
        return []
    me = equity.resample("ME").last().dropna()
    if me.empty:
        return []
    out: list[dict[str, Any]] = []
    for i, (dt, val) in enumerate(me.items()):
        base = float(equity.iloc[0]) if i == 0 else float(me.iloc[i - 1])
        rp = (float(val) / base - 1.0) * 100.0
        out.append(
            {
                "time": _to_ts(pd.Timestamp(dt)),
                "period": pd.Timestamp(dt).strftime("%Y-%m"),
                "return_pct": round(rp, 3),
            }
        )
    return out


def ath_interval_segments(equity: pd.Series) -> list[dict[str, Any]]:
    """Compute drawdown and recovery segments between consecutive month-end ATHs."""
    if len(equity) < 20:
        return []

    me = equity.resample("ME").last().dropna()
    if len(me) < 3:
        return []

    cm = me.cummax()
    new_high = (cm.diff() > 0).fillna(False)
    new_high.iloc[0] = True
    ath_idx = list(me.index[new_high.to_numpy()])
    if len(ath_idx) < 2:
        return []

    segments: list[dict[str, Any]] = []
    for i in range(len(ath_idx) - 1):
        d0, d1 = ath_idx[i], ath_idx[i + 1]
        v_peak = float(me.loc[d0])
        v_next = float(me.loc[d1])
        window = equity.loc[d0:d1]
        if window.empty:
            continue
        trough_val = float(window.min())
        trough_dt = window.idxmin()
        dd_pct = (trough_val / v_peak - 1.0) * 100.0 if v_peak > 0 else 0.0
        rec_pct = (v_next / trough_val - 1.0) * 100.0 if trough_val > 0 else 0.0
        days = int((pd.Timestamp(d1) - pd.Timestamp(d0)).days)
        segments.append(
            {
                "segment_index": i + 1,
                "from_ath_date": str(pd.Timestamp(d0).date()),
                "to_next_ath_date": str(pd.Timestamp(d1).date()),
                "peak_value": round(v_peak, 2),
                "trough_date": str(pd.Timestamp(trough_dt).date()),
                "trough_value": round(trough_val, 2),
                "drawdown_pct": round(dd_pct, 2),
                "recovery_to_next_ath_pct": round(rec_pct, 2),
                "calendar_days": days,
            }
        )
    return segments

