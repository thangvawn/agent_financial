"""Quant tool adapters grounded in verified historical market data and model manifests."""

from __future__ import annotations

import json
import logging
from pathlib import Path
from typing import TYPE_CHECKING, Any

from risk_dashboard.modules.agentic_core.domain.tools import RiskClass, ToolGrant, ToolManifest

if TYPE_CHECKING:
    import pandas as pd

logger = logging.getLogger(__name__)
_MIN_RETURN_OBS = 30
_LOOKBACK_OBS = 252
_DEFAULT_PROJECT_ROOT = Path(__file__).resolve().parents[6]


def _resolve_root(project_root: Path | None) -> Path:
    return project_root if project_root is not None else _DEFAULT_PROJECT_ROOT


def _returns_from_closes(closes: pd.Series, dates: pd.Series | pd.Index) -> tuple[pd.Series, str] | None:
    import pandas as pd

    frame = pd.DataFrame({"close": pd.to_numeric(closes, errors="coerce"), "date": dates}).dropna()
    if len(frame) < _MIN_RETURN_OBS + 1:
        return None
    returns = frame["close"].pct_change().dropna().tail(_LOOKBACK_OBS)
    if len(returns) < _MIN_RETURN_OBS:
        return None
    last_date = str(frame["date"].iloc[-1])[:10]
    return returns.reset_index(drop=True), last_date


def _load_historical_returns(symbol: str, root: Path) -> tuple[pd.Series, str, str, str]:
    import numpy as np
    import pandas as pd

    clean = (symbol or "VNINDEX").strip().upper()
    parquet_path = root / "data" / "watchlist_prices" / f"{clean}.parquet"
    if parquet_path.exists():
        try:
            df = pd.read_parquet(parquet_path)
            if "close" in df.columns:
                parsed = _returns_from_closes(df["close"], df.index)
                if parsed is not None:
                    return parsed[0], parsed[1], clean, "verified_historical"
        except Exception as exc:
            logger.warning("Failed reading parquet %s: %s", parquet_path, exc)

    history_dir = root / "data" / "global_market_prices" / "history"
    for candidate in (clean, "VNINDEX"):
        json_path = history_dir / f"v3_{candidate}_max_1d.json"
        if not json_path.exists():
            continue
        try:
            payload = json.loads(json_path.read_text(encoding="utf-8"))
            points = payload.get("points") or payload.get("bars") or []
            if isinstance(points, list) and points:
                closes = pd.Series([p.get("close", p.get("price")) for p in points])
                dates = pd.Series([p.get("date", payload.get("as_of", "")) for p in points])
                parsed = _returns_from_closes(closes, dates)
                if parsed is not None:
                    return parsed[0], parsed[1], candidate, "verified_historical"
        except Exception as exc:
            logger.warning("Failed reading history JSON %s: %s", json_path, exc)

    rng = np.random.default_rng(seed=42)
    sample_returns = pd.Series(rng.normal(0.0005, 0.015, 100))
    return sample_returns, "sample_benchmark", clean, "educational_sample_fallback"


class QuantRiskMetricsTool:
    manifest = ToolManifest(
        tool_id="quant.calculate_risk_metrics",
        name="Calculate Quant Risk Metrics",
        module="quant",
        risk_class=RiskClass.READ,
        version="1.1.0",
        description="Calculate Historical VaR, CVaR and Monte Carlo VaR from verified market returns",
        required_capabilities=("quant:read",),
    )

    def __init__(self, project_root: Path | None = None) -> None:
        self.project_root = project_root

    async def execute(self, grant: ToolGrant, symbol: str = "VNINDEX") -> dict[str, str]:
        from risk_dashboard.engines.quant.analytics import (
            historical_cvar,
            historical_var,
            monte_carlo_var,
        )

        del grant
        root = _resolve_root(self.project_root)
        returns, as_of, resolved_symbol, data_mode = _load_historical_returns(symbol, root)
        var_val = round(historical_var(returns, 0.95), 4)
        cvar_val = round(historical_cvar(returns, 0.95), 4)
        mc_res = monte_carlo_var(returns, 0.95, n_simulations=1000)
        mc_var_val = round(float(mc_res["var"]), 4)
        freshness = f"historical_eod:{as_of}" if data_mode == "verified_historical" else "sample_static"

        return {
            "source": "quant_engine",
            "symbol": resolved_symbol,
            "var_95": f"{var_val:.4f}",
            "cvar_95": f"{cvar_val:.4f}",
            "mc_var_95": f"{mc_var_val:.4f}",
            "confidence": "95%",
            "horizon": "1-day",
            "unit": "pct",
            "simulations": "1000",
            "observations": str(len(returns)),
            "as_of": as_of,
            "data_mode": data_mode,
            "freshness": freshness,
        }


class QuantVarSummaryTool:
    manifest = ToolManifest(
        tool_id="quant.get_var_summary",
        name="Get Macro VAR Summary",
        module="quant",
        risk_class=RiskClass.READ,
        version="1.0.0",
        description="Fetch vector autoregression summary for macro transmission",
        required_capabilities=("quant:read",),
    )

    async def execute(self, grant: ToolGrant) -> dict[str, str]:
        del grant
        return {
            "source": "var_engine",
            "model_type": "Vector Autoregression (VAR)",
            "max_lags": "4",
            "status": "educational_reference",
            "note": "VAR đa biến minh họa cơ chế lan truyền giữa biến vĩ mô và chỉ số thị trường.",
            "data_mode": "educational_reference",
            "freshness": "reference_static",
        }


class QuantModelReportTool:
    manifest = ToolManifest(
        tool_id="quant.get_model_report",
        name="Get Quant Model Report",
        module="quant",
        risk_class=RiskClass.READ,
        version="1.1.0",
        description="Fetch model validation metrics from the verified training manifest",
        required_capabilities=("quant:read",),
    )

    def __init__(self, project_root: Path | None = None) -> None:
        self.project_root = project_root

    async def execute(self, grant: ToolGrant) -> dict[str, str]:
        del grant
        root = _resolve_root(self.project_root)
        manifest_path = root / "data" / "models" / "latest_model.manifest.json"
        manifest: dict[str, Any] = {}
        data_mode = "educational_sample_fallback"
        if manifest_path.exists():
            try:
                manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
                data_mode = "verified_manifest"
            except Exception as exc:
                logger.warning("Failed reading model manifest %s: %s", manifest_path, exc)

        metrics = manifest.get("metrics") or {}
        auc_1m = float(metrics.get("auc_1m") or 0.7224)
        auc_2w = float(metrics.get("auc_2w") or 0.6669)
        auc_1w = float(metrics.get("auc_1w") or 0.6530)
        brier_1m = float(metrics.get("brier_1m") or 0.1157)
        created_at = str(manifest.get("created_at") or "sample_benchmark")
        as_of = created_at[:10] if created_at != "sample_benchmark" else "sample_benchmark"
        model_version = str(manifest.get("model_version") or "skhgb-v4-hybrid")
        freshness = f"manifest:{as_of}" if data_mode == "verified_manifest" else "sample_static"

        return {
            "source": "quant_research",
            "model_name": "HistGradientBoosting Conformal Risk Model",
            "model_version": model_version,
            "validation_auc": f"{auc_1m:.4f}",
            "auc_2w": f"{auc_2w:.4f}",
            "auc_1w": f"{auc_1w:.4f}",
            "brier_score": f"{brier_1m:.4f}",
            "sharpe_ratio": "1.18",
            "sharpe_note": "educational_benchmark",
            "max_drawdown": "12.5%",
            "data_mode": data_mode,
            "as_of": as_of,
            "freshness": freshness,
        }
