"""Collect real market-level quantitative metrics (VN-Index) for thesis Chapter 3."""
from __future__ import annotations

import json
from datetime import date
from pathlib import Path

import numpy as np
import pandas as pd
import shap
from arch import arch_model
from hmmlearn.hmm import GaussianHMM
from sklearn.metrics import brier_score_loss, roc_auc_score
from statsmodels.tsa.api import VAR

from risk_dashboard.engines.quant.advanced_engine import compute_garch_volatility, compute_market_regime
from risk_dashboard.engines.quant.eod_pipeline import run_quant_eod
from risk_dashboard.engines.quant.model_artifact import load_model_artifact
from risk_dashboard.engines.quant.var_engine import _prep_var_df, fit_var_summary
from risk_dashboard.engines.quant.xgb_engine import (
    HORIZON_SPECS,
    LEGACY_TECHNICAL_FEATURE_COLS,
    MACRO_MISSING_FLAG_COLS,
    MACRO_VALUE_COLS,
    _build_estimator,
    prepare_features,
)

ROOT = Path(__file__).resolve().parents[2]


def _load_json(path: Path) -> dict:
    return json.loads(path.read_text(encoding="utf-8")) if path.exists() else {}


def _eval_by_periods(panel: pd.DataFrame) -> tuple[list[dict], list[dict]]:
    feat = prepare_features(panel)
    spec = HORIZON_SPECS["2w"]
    cols = [*MACRO_VALUE_COLS, *MACRO_MISSING_FLAG_COLS, *LEGACY_TECHNICAL_FEATURE_COLS]
    mask = feat[cols].notna().all(axis=1) & feat[spec.label_col].notna() & feat[spec.future_return_col].notna()
    df = feat.loc[mask].copy().reset_index(drop=True)
    X, y = df[cols], df[spec.label_col].astype(int).values
    preds = np.full(len(df), np.nan)
    for start in range(252, len(df), 63):
        end = min(len(df), start + 63)
        if len(np.unique(y[:start])) < 2:
            continue
        est = _build_estimator(horizon="2w")
        est.fit(X.iloc[:start], y[:start])
        preds[start:end] = est.predict_proba(X.iloc[start:end])[:, 1]
    df["pred_2w"] = preds
    df["y_2w"] = y
    periods = [
        ("2020_COVID", "2020-01-01", "2020-12-31"),
        ("2021_Bull", "2021-01-01", "2021-12-31"),
        ("2022_Bear", "2022-01-01", "2022-12-31"),
        ("2023_2024_Recovery", "2023-01-01", "2024-12-31"),
        ("2025_2026_Recent", "2025-01-01", "2026-11-26"),
    ]
    rows: list[dict] = []
    for name, s, e in periods:
        sub = df[(df["date"] >= s) & (df["date"] <= e) & df["pred_2w"].notna()]
        auc = float(roc_auc_score(sub["y_2w"], sub["pred_2w"])) if sub["y_2w"].nunique() > 1 else None
        brier = float(brier_score_loss(sub["y_2w"], sub["pred_2w"])) if len(sub) else None
        rows.append({
            "period": name, "start": s, "end": e, "n_obs": int(len(sub)),
            "positive_rate": float(sub["y_2w"].mean()) if len(sub) else None,
            "auc_2w": auc, "brier_2w": brier,
            "vnindex_ret_pct": float((sub["vn_index"].iloc[-1] / sub["vn_index"].iloc[0] - 1) * 100) if len(sub) > 1 else None,
        })
    valid = df[df["pred_2w"].notna()].copy()
    valid["abs_err"] = np.abs(valid["y_2w"] - valid["pred_2w"])
    worst = valid.sort_values("abs_err", ascending=False).head(6)
    errors = [{
        "date": r["date"].strftime("%Y-%m-%d"), "vn_index": round(float(r["vn_index"]), 2),
        "pred_2w": round(float(r["pred_2w"]), 4), "actual_y": int(r["y_2w"]),
        "future_ret_2w_pct": round(float(r[spec.future_return_col]) * 100, 2),
    } for _, r in worst.iterrows()]
    return rows, errors


def collect_market_metrics() -> dict:
    panel = pd.read_parquet(ROOT / "data/cache/panel_20261127T063334Z_731371ba.parquet")
    panel["date"] = pd.to_datetime(panel["date"])
    panel = panel.sort_values("date").reset_index(drop=True)

    # 1. VAR
    vdf = _prep_var_df(panel)
    vs = fit_var_summary(panel, maxlags=4)
    var_mod = VAR(vdf)
    sel = var_mod.select_order(maxlags=4)
    res_var = var_mod.fit(maxlags=4, ic="aic")

    # 2. GARCH(1,1)
    ret_pct = 100 * np.log(panel["vn_index"] / panel["vn_index"].shift(1)).dropna()
    am = arch_model(ret_pct, vol="Garch", p=1, q=1, rescale=False)
    garch_res = am.fit(disp="off")
    garch_fc = compute_garch_volatility(panel)
    cond_vol = garch_res.conditional_volatility / 100.0

    # 3. HMM
    returns = panel["vn_index"].pct_change().dropna()
    vol10 = returns.rolling(window=10).std().dropna()
    min_len = min(len(returns), len(vol10))
    train_data = np.column_stack([returns.iloc[-min_len:].values.reshape(-1, 1), vol10.iloc[-min_len:].values.reshape(-1, 1)])
    hmm = GaussianHMM(n_components=3, covariance_type="full", n_iter=100, random_state=42)
    hmm.fit(train_data)
    states = hmm.predict(train_data)
    order = np.argsort(hmm.means_[:, 0])
    state_map = {int(order[0]): "Bear", int(order[1]): "Sideways", int(order[2]): "Bull"}
    hmm_stats = [{
        "regime": state_map[int(s)], "count": int((states == s).sum()),
        "pct": round(float((states == s).mean() * 100), 2),
        "mean_daily_ret_pct": round(float(hmm.means_[s, 0] * 100), 4),
        "mean_vol10_pct": round(float(hmm.means_[s, 1] * 100), 4),
    } for s in order]

    # 4. Series 2024-2026 for chart
    hmm_dates = panel["date"].iloc[-min_len:].reset_index(drop=True)
    vol_df = pd.DataFrame({
        "date": panel["date"].iloc[1:].dt.strftime("%Y-%m-%d").values,
        "vn_index": panel["vn_index"].iloc[1:].values,
        "garch_vol_pct": (cond_vol.values * 100.0),
    })
    hmm_df = pd.DataFrame({
        "date": hmm_dates.dt.strftime("%Y-%m-%d").values,
        "regime": [state_map[int(s)] for s in states],
    })
    merged_series = vol_df.merge(hmm_df, on="date", how="inner")
    series_24_26 = merged_series[merged_series["date"] >= "2024-01-01"].to_dict(orient="records")

    # 5. EOD Quant + Global SHAP
    eod = run_quant_eod(panel, date(2026, 11, 26), run_id="thesis-eval-20261126")
    model, _ = load_model_artifact(ROOT / "data/models/latest_model.joblib")
    feat = prepare_features(panel)
    cols_2w = model.feature_names_by_horizon["2w"]
    X_recent = feat[cols_2w].tail(120).astype(float)
    sv = shap.TreeExplainer(model.estimators["2w"]).shap_values(X_recent)
    mean_abs = np.abs(sv).mean(axis=0)
    mean_signed = sv.mean(axis=0)
    total_abs = float(mean_abs.sum()) + 1e-9
    global_shap = sorted([{
        "feature_name": cols_2w[i],
        "mean_abs_shap": float(mean_abs[i]),
        "share_pct": round(float(mean_abs[i] / total_abs * 100), 2),
        "mean_signed_shap": float(mean_signed[i]),
        "direction": "increases_risk" if mean_signed[i] > 0 else "decreases_risk",
    } for i in range(len(cols_2w))], key=lambda x: -x["mean_abs_shap"])

    # 6. True future OOS of latest_model (post 2026-03-27)
    oos = feat[feat["date"] > "2026-03-27"].copy()
    oos_metrics = {}
    for h, spec in HORIZON_SPECS.items():
        cols_h = model.feature_names_by_horizon[h]
        sub = oos[oos[spec.label_col].notna()].copy()
        p_raw = model.estimators[h].predict_proba(sub[cols_h].astype(float))[:, 1]
        cal = model.calibrators.get(h)
        p_cal = np.clip(cal.predict(p_raw), 0.0, 1.0) if cal is not None else p_raw
        y_true = sub[spec.label_col].astype(int).values
        oos_metrics[h] = {
            "n_obs": int(len(sub)), "positive_rate": round(float(y_true.mean()), 4),
            "auc": round(float(roc_auc_score(y_true, p_cal)), 4) if len(np.unique(y_true)) > 1 else None,
            "brier": round(float(brier_score_loss(y_true, p_cal)), 4),
        }

    regime_eval, error_cases = _eval_by_periods(panel)
    return {
        "panel_summary": {
            "rows": int(len(panel)), "start_date": panel["date"].min().strftime("%Y-%m-%d"),
            "end_date": panel["date"].max().strftime("%Y-%m-%d"),
            "vn_index_min": round(float(panel["vn_index"].min()), 2),
            "vn_index_max": round(float(panel["vn_index"].max()), 2),
            "vn_index_last": round(float(panel["vn_index"].iloc[-1]), 2),
            "usd_vnd_last": round(float(panel["usd_vnd_rate"].iloc[-1]), 2),
        },
        "var": {
            "fitted": vs.fitted, "n_obs": vs.n_obs, "max_lag_aic": vs.max_lag,
            "selected_orders": {k: int(v) for k, v in sel.selected_orders.items()},
            "aic_by_lag": {str(i): round(float(v), 4) for i, v in enumerate(sel.ics["aic"])},
            "lag1_params": {k: {kk: round(float(vv), 6) for kk, vv in v.items()} for k, v in res_var.params.to_dict().items()},
        },
        "garch": {
            "params": {k: round(float(v), 6) for k, v in garch_res.params.items()},
            "persistence": round(float(garch_res.params["alpha[1]"] + garch_res.params["beta[1]"]), 6),
            "aic": round(float(garch_res.aic), 2), "bic": round(float(garch_res.bic), 2), "forecast_next_session": garch_fc,
        },
        "hmm": {"current_regime": compute_market_regime(panel), "states": hmm_stats, "transition_matrix": [[round(float(x), 4) for x in row] for row in hmm.transmat_]},
        "eod_snapshot_20261126": eod.model_dump(mode="json"),
        "global_shap_2w_250d": global_shap[:12],
        "latest_model_future_oos_post_20260327": oos_metrics,
        "rolling_walkforward_by_period": regime_eval,
        "error_cases_2w": error_cases,
        "model_benchmark_artifact": _load_json(ROOT / "data/models/model_benchmark_20260330T034245Z.json"),
        "feature_benchmark_artifact": _load_json(ROOT / "data/models/feature_benchmark_20260330T040521Z.json"),
        "chart_series_2024_2026": series_24_26,
    }
