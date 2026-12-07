"""Matplotlib/Seaborn helpers for 300 DPI Vietnamese thesis charts."""
from __future__ import annotations

from pathlib import Path

import matplotlib.dates as mdates
import matplotlib.pyplot as plt
import numpy as np
import pandas as pd


def setup_style() -> None:
    plt.rcParams.update({
        "font.family": "sans-serif",
        "font.sans-serif": ["DejaVu Sans", "Arial Unicode MS", "Helvetica"],
        "axes.unicode_minus": False,
        "figure.dpi": 300,
        "savefig.dpi": 300,
        "axes.edgecolor": "#cbd5e1",
        "axes.linewidth": 0.8,
        "grid.color": "#e2e8f0",
        "grid.linestyle": "--",
        "grid.linewidth": 0.6,
        "axes.titlesize": 11.5,
        "axes.titleweight": "bold",
        "axes.labelsize": 9.5,
        "xtick.labelsize": 8.5,
        "ytick.labelsize": 8.5,
        "legend.fontsize": 8.2,
        "figure.facecolor": "#ffffff",
        "axes.facecolor": "#ffffff",
    })


def save_chart(fig: plt.Figure, out_dir: Path, filename: str) -> Path:
    out_dir.mkdir(parents=True, exist_ok=True)
    path = out_dir / filename
    fig.savefig(path, dpi=300, bbox_inches="tight", facecolor="#ffffff")
    plt.close(fig)
    return path


def plot_vnindex_volatility_regime(data: dict, out_dir: Path) -> Path:
    series = pd.DataFrame(data["market_level_vnindex"]["chart_series_2024_2026"])
    series["dt"] = pd.to_datetime(series["date"])
    garch_fc = data["market_level_vnindex"]["garch"]["forecast_next_session"]

    fig, (ax1, ax2) = plt.subplots(2, 1, figsize=(11, 6.8), sharex=True, gridspec_kw={"height_ratios": [1.5, 1]})
    regime_colors = {"Bear": "#fee2e2", "Sideways": "#e0f2fe", "Bull": "#dcfce7"}
    regime_vi = {"Bear": "Bear (Gấu)", "Sideways": "Sideways (Đi ngang)", "Bull": "Bull (Bò)"}

    for idx in range(len(series) - 1):
        reg = series["regime"].iloc[idx]
        ax1.axvspan(series["dt"].iloc[idx], series["dt"].iloc[idx + 1], color=regime_colors.get(reg, "#f8fafc"), alpha=0.65, lw=0)
    ax1.plot(series["dt"], series["vn_index"], color="#0f172a", lw=1.6, label="VN-Index đóng cửa")
    for reg, col in regime_colors.items():
        ax1.fill_between([], [], [], color=col, alpha=0.75, label=f"Trạng thái HMM: {regime_vi[reg]}")
    ax1.set_title("Biến động VN-Index theo trạng thái HMM (2024–2026) và Độ biến động GARCH(1,1)")
    ax1.set_ylabel("Chỉ số VN-Index (điểm)")
    ax1.grid(True, alpha=0.6)
    ax1.legend(loc="upper left", ncol=2, frameon=True, facecolor="#ffffff", framealpha=0.9)

    ax2.plot(series["dt"], series["garch_vol_pct"], color="#dc2626", lw=1.2, label="Biến động có điều kiện GARCH(1,1) (%/ngày)")
    ax2.axhline(garch_fc["expected_volatility"] * 100.0, color="#7c3aed", ls="--", lw=1.1,
                label=f"Dự báo phiên kế tiếp: {garch_fc['expected_volatility']*100:.2f}%/ngày")
    ax2.set_ylabel("Độ biến động (%/ngày)")
    ax2.set_xlabel("Thời gian giao dịch")
    ax2.grid(True, alpha=0.6)
    ax2.legend(loc="upper left", frameon=True, facecolor="#ffffff", framealpha=0.9)
    ax2.xaxis.set_major_locator(mdates.MonthLocator(interval=3))
    ax2.xaxis.set_major_formatter(mdates.DateFormatter("%m/%Y"))
    fig.tight_layout()
    return save_chart(fig, out_dir, "01_vnindex_volatility_regime.png")


def plot_shap_and_models(data: dict, out_dir: Path) -> Path:
    mkt = data["market_level_vnindex"]
    gshap = mkt["global_shap_2w_250d"][:10][::-1]
    bench = [r for r in mkt["model_benchmark_artifact"].get("results", []) if r.get("horizon") == "1m"]
    bench = sorted(bench, key=lambda r: r.get("auc") or 0.0)

    fig, (ax1, ax2) = plt.subplots(1, 2, figsize=(12.2, 5.4))
    names = [x["feature_name"] for x in gshap]
    shares = [x["share_pct"] for x in gshap]
    colors = ["#ef4444" if x["direction"] == "increases_risk" else "#10b981" for x in gshap]
    bars1 = ax1.barh(names, shares, color=colors, edgecolor="#334155", linewidth=0.4)
    for b, val in zip(bars1, shares):
        ax1.text(val + 0.4, b.get_y() + b.get_height() / 2, f"{val:.1f}%", va="center", fontsize=8)
    ax1.set_title("Đóng góp SHAP toàn cục (Top 10 đặc trưng, 120 phiên)")
    ax1.set_xlabel("Tỷ trọng đóng góp |SHAP| (%)")
    ax1.set_xlim(0, max(shares) * 1.22)
    ax1.grid(True, axis="x", alpha=0.6)
    ax1.barh([], [], color="#ef4444", label="Tăng xác suất rủi ro")
    ax1.barh([], [], color="#10b981", label="Giảm xác suất rủi ro")
    ax1.legend(loc="lower right", frameon=True)

    mnames = [r["model_name"] for r in bench]
    aucs = [r["auc"] for r in bench]
    mcols = ["#2563eb" if "hist_gradient_boosting_tuned" in m else "#64748b" for m in mnames]
    bars2 = ax2.barh(mnames, aucs, color=mcols, edgecolor="#1e293b", linewidth=0.4)
    ax2.axvline(0.5, color="#94a3b8", ls=":", lw=1.0, label="Ngẫu nhiên (AUC = 0.50)")
    for b, val in zip(bars2, aucs):
        ax2.text(val + 0.008, b.get_y() + b.get_height() / 2, f"{val:.3f}", va="center", fontsize=8)
    ax2.set_title("So sánh ROC-AUC ngoài mẫu (khung 1 tháng)")
    ax2.set_xlabel("Chỉ số ROC-AUC (tập Holdout)")
    ax2.set_xlim(0.4, max(aucs) + 0.08)
    ax2.grid(True, axis="x", alpha=0.6)
    ax2.legend(loc="lower right", frameon=True)
    fig.tight_layout()
    return save_chart(fig, out_dir, "02_shap_feature_importance.png")


def _drawdown_pct(equity: list[float]) -> np.ndarray:
    arr = np.asarray(equity, dtype=float)
    peak = np.maximum.accumulate(arr)
    return (arr / peak - 1.0) * 100.0


def plot_equity_curves(data: dict, out_dir: Path) -> Path:
    syms = data["stock_level_quanta"]["symbols"]
    fig, axes = plt.subplots(1, 3, figsize=(13.5, 4.4), sharey=False)
    for ax, sym in zip(axes, ("FPT", "HPG", "VCB")):
        sdata = syms[sym]
        best_aq = max(sdata["autoquant_templates_holdout"], key=lambda x: x["metrics"]["totalReturnPct"])
        aq_df = pd.DataFrame(best_aq["equity_curve"])
        e95_df = pd.DataFrame(sdata["quanta_ema95_holdout"]["equity_curve"])
        dt = pd.to_datetime(aq_df["time"])

        ax.plot(dt, aq_df["benchmark"] / 1e6, color="#64748b", ls="--", lw=1.3, label=f"Mua & Giữ ({sdata['buy_hold_holdout_pct']:+.1f}%)")
        ax.plot(dt, aq_df["equity"] / 1e6, color="#2563eb", lw=1.7, label=f"AutoQuant {best_aq['id']} ({best_aq['metrics']['totalReturnPct']:+.1f}%)")
        ax.plot(dt, e95_df["equity"] / 1e6, color="#059669", lw=1.5, label=f"EMA(9,21)+Vol 95% ({sdata['quanta_ema95_holdout']['metrics']['totalReturnPct']:+.1f}%)")
        ax.axhline(100.0, color="#cbd5e1", ls=":", lw=0.9)
        ax.set_title(f"{sym} (Holdout 2025–2026)")
        ax.set_ylabel("Giá trị tài sản (triệu đồng)")
        ax.grid(True, alpha=0.55)
        ax.legend(loc="best", fontsize=7.6, frameon=True)
        ax.xaxis.set_major_locator(mdates.MonthLocator(interval=5))
        ax.xaxis.set_major_formatter(mdates.DateFormatter("%m/%y"))
    fig.suptitle("Đường vốn thực nghiệm ngoài mẫu (FPT, HPG, VCB) — Phí 0,15%/0,25%, lô 100 cp, T+2.5", fontsize=11.5, fontweight="bold", y=1.02)
    fig.tight_layout()
    return save_chart(fig, out_dir, "03_backtest_equity_fpt_hpg_vcb.png")


def plot_drawdown_and_metrics(data: dict, out_dir: Path) -> Path:
    syms = data["stock_level_quanta"]["symbols"]
    fig, (ax1, ax2) = plt.subplots(1, 2, figsize=(12.2, 4.8))
    colors = {"FPT": "#2563eb", "HPG": "#059669", "VCB": "#d97706"}
    ret_aq, ret_bh, mdd_aq, mdd_bh = [], [], [], []
    labels = ["FPT", "HPG", "VCB"]

    for sym in labels:
        sdata = syms[sym]
        best_aq = max(sdata["autoquant_templates_holdout"], key=lambda x: x["metrics"]["totalReturnPct"])
        df = pd.DataFrame(best_aq["equity_curve"])
        dt = pd.to_datetime(df["time"])
        dd_aq = _drawdown_pct(df["equity"].tolist())
        dd_bh = _drawdown_pct(df["benchmark"].tolist())
        ax1.plot(dt, dd_aq, color=colors[sym], lw=1.6, label=f"{sym} AutoQuant (MDD: {best_aq['metrics']['maxDrawdown']:.2f}%)")
        ax1.plot(dt, dd_bh, color=colors[sym], lw=0.9, ls=":", alpha=0.75, label=f"{sym} Mua & Giữ (MDD: {abs(dd_bh.min()):.1f}%)")
        ret_aq.append(best_aq["metrics"]["totalReturnPct"])
        ret_bh.append(sdata["buy_hold_holdout_pct"])
        mdd_aq.append(best_aq["metrics"]["maxDrawdown"])
        mdd_bh.append(float(abs(dd_bh.min())))

    ax1.set_title("Đường sụt giảm vốn (Underwater Drawdown) ngoài mẫu")
    ax1.set_ylabel("Mức sụt giảm từ đỉnh (%)")
    ax1.grid(True, alpha=0.55)
    ax1.legend(loc="lower left", fontsize=7.4, ncol=2)
    ax1.xaxis.set_major_locator(mdates.MonthLocator(interval=5))
    ax1.xaxis.set_major_formatter(mdates.DateFormatter("%m/%y"))

    x = np.arange(len(labels))
    w = 0.2
    ax2.bar(x - 1.5 * w, ret_aq, w, label="Lợi suất AutoQuant (%)", color="#2563eb")
    ax2.bar(x - 0.5 * w, ret_bh, w, label="Lợi suất Mua & Giữ (%)", color="#94a3b8")
    ax2.bar(x + 0.5 * w, mdd_aq, w, label="MDD AutoQuant (%)", color="#10b981")
    ax2.bar(x + 1.5 * w, mdd_bh, w, label="MDD Mua & Giữ (%)", color="#ef4444")
    ax2.axhline(0, color="#334155", lw=0.8)
    ax2.set_xticks(x)
    ax2.set_xticklabels(labels)
    ax2.set_ylabel("Phần trăm (%)")
    ax2.set_title("So sánh Lợi suất và Max Drawdown (Holdout 2025–2026)")
    ax2.grid(True, axis="y", alpha=0.55)
    ax2.legend(loc="lower left", fontsize=7.6)
    fig.tight_layout()
    return save_chart(fig, out_dir, "04_backtest_drawdown_metrics.png")
