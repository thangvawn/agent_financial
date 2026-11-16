from __future__ import annotations

import os
import re
from datetime import date, datetime, timezone

from risk_dashboard.modules.pro_lab.domain.entities import (
    ProLabBlueprint,
    ProLabExperiment,
    ProLabExperimentRun,
    ProLabWorkspaceState,
)
from risk_dashboard.modules.pro_lab.domain.ports import (
    ProLabBlueprintRepository,
    ProLabExperimentRepository,
)
from risk_dashboard.modules.pro_lab.schemas.responses import (
    ProLabBlueprintResponse,
    ProLabExperimentResponse,
    ProLabExperimentRunResponse,
    ProLabWorkspaceStateResponse,
)


def is_pro_lab_local_test_open() -> bool:
    explicit = os.getenv("PRO_LAB_LOCAL_TEST_OPEN", "").strip().lower()
    # Intentionally opt-in via environment variable; never implicitly open in dev mode.
    return explicit in {"1", "true", "yes", "on"}


def to_blueprint_response(item: ProLabBlueprint) -> ProLabBlueprintResponse:
    return ProLabBlueprintResponse(
        blueprint_id=item.blueprint_id,
        name=item.name,
        objective=item.objective,
        asset_universe=list(item.asset_universe),
        benchmark=item.benchmark,
        rebalance_frequency=item.rebalance_frequency,
        risk_constraints=item.risk_constraints,
        assumptions_note=item.assumptions_note,
        status=item.status,
        created_at=item.created_at,
        updated_at=item.updated_at,
    )


def to_experiment_response(item: ProLabExperiment) -> ProLabExperimentResponse:
    return ProLabExperimentResponse(
        experiment_id=item.experiment_id,
        blueprint_id=item.blueprint_id,
        experiment_type=item.experiment_type,
        status=item.status,
        created_at=item.created_at,
        review_status=item.review_status,
        review_notes=item.review_notes,
        reviewed_at=item.reviewed_at,
        reviewer_id=item.reviewer_id,
        notebook_sections=list(item.output_payload.get("notebook_sections", [])),
        caveats=list(item.output_payload.get("caveats", [])),
        engine_result=item.output_payload.get("engine_result"),
    )


def _to_run_response(item: ProLabExperimentRun) -> ProLabExperimentRunResponse:
    return ProLabExperimentRunResponse(
        run_id=item.run_id,
        user_id=item.user_id,
        experiment_id=item.experiment_id,
        blueprint_id=item.blueprint_id,
        provider_id=item.provider_id,
        command_id=item.command_id,
        status=item.status,
        input_payload=item.input_payload,
        output_payload=item.output_payload,
        logs=list(item.logs),
        progress_pct=item.progress_pct,
        safety_flags=list(item.safety_flags),
        data_freshness=item.data_freshness,
        created_at=item.created_at,
        completed_at=item.completed_at,
    )


def _to_workspace_state_response(item: ProLabWorkspaceState) -> ProLabWorkspaceStateResponse:
    return ProLabWorkspaceStateResponse(
        workspace_id=item.workspace_id,
        user_id=item.user_id,
        active_page=item.active_page,
        open_panels=list(item.open_panels),
        selected_blueprint_id=item.selected_blueprint_id,
        selected_experiment_id=item.selected_experiment_id,
        layout=item.layout,
        notes=item.notes,
        version=item.version,
        updated_at=item.updated_at,
    )


def _last_equity_value(result: dict[str, object]) -> object:
    series = result.get("series")
    if isinstance(series, dict):
        portfolio = series.get("portfolio")
        if isinstance(portfolio, list) and portfolio and isinstance(portfolio[-1], dict):
            return portfolio[-1].get("value")
    if isinstance(series, list) and series and isinstance(series[-1], dict):
        last = series[-1]
        return last.get("portfolio_value") or last.get("equity") or last.get("value")
    return None


def _build_offline_backtest_result(
    *,
    tickers: list[str],
    start_date: date,
    end_date: date,
    initial_capital: float,
    timeframe: str,
    reason: str,
) -> dict[str, object]:
    normalized = [item.strip().upper() for item in tickers if item and item.strip()]
    asset_count = max(len(normalized), 1)
    start_ts = int(datetime(start_date.year, start_date.month, start_date.day, tzinfo=timezone.utc).timestamp())
    end_ts = int(datetime(end_date.year, end_date.month, end_date.day, tzinfo=timezone.utc).timestamp())
    warning = f"Historical market feed unavailable, so Pro Lab returned an offline educational fallback. Original engine message: {reason}"
    return {
        "tickers": normalized,
        "weights": {ticker: round(1 / asset_count, 6) for ticker in normalized},
        "start_date": start_date.isoformat(),
        "end_date": end_date.isoformat(),
        "interval": timeframe,
        "initial_capital": float(initial_capital),
        "metrics": {"final_value": float(initial_capital), "ending_value": float(initial_capital), "total_return_pct": 0.0, "max_drawdown_pct": 0.0, "sharpe": 0.0, "trading_days": 2},
        "series": {"portfolio": [{"time": start_ts, "value": float(initial_capital)}, {"time": end_ts, "value": float(initial_capital)}]},
        "monthly_returns": [],
        "ath_segments": [],
        "benchmark_label": None,
        "warnings": [warning],
        "source": "offline_fallback",
    }


def _strategy_config_from_text(strategy_text: str | None) -> dict[str, object] | None:
    text = (strategy_text or "").lower()
    if not text:
        return None
    if "volume" in text or "btc" in text or "stop" in text:
        return {"volume_spike_multiplier": 2.0, "btc_daily_change_min_pct": 3.0, "stop_loss_pct": 4.0}
    sma_match = re.search(r"sma[_\s-]?(\d{1,3})", text)
    if sma_match and "close" in text:
        return {"mode": "sma_trend", "sma_window": float(sma_match.group(1))}
    return None


def _parse_iso_date(value: str, *, field_name: str) -> date:
    try:
        return date.fromisoformat(value)
    except ValueError as exc:
        raise ValueError(f"{field_name} phải có định dạng YYYY-MM-DD.") from exc


def _format_metric(value: object) -> str:
    if value is None:
        return "n/a"
    try:
        return f"{float(value):,.2f}"
    except (TypeError, ValueError):
        return str(value)


def _format_pct(value: object) -> str:
    if value is None:
        return "n/a"
    try:
        return f"{float(value):.2f}%"
    except (TypeError, ValueError):
        return str(value)


class _EmptyExperimentRepo(ProLabExperimentRepository):
    def save(self, experiment: ProLabExperiment) -> ProLabExperiment:
        return experiment
    def list_by_user(self, *, user_id: str) -> list[ProLabExperiment]:
        return []
    def list_all(self) -> list[ProLabExperiment]:
        return []
    def get(self, *, experiment_id: str) -> ProLabExperiment | None:
        return None
    def review(self, *, experiment_id: str, review_status: str, review_notes: str | None, reviewer_id: str) -> ProLabExperiment | None:
        return None


class _EmptyBlueprintRepo(ProLabBlueprintRepository):
    def save(self, blueprint: ProLabBlueprint) -> ProLabBlueprint:
        return blueprint
    def list_by_user(self, *, user_id: str) -> list[ProLabBlueprint]:
        return []
    def get(self, *, blueprint_id: str) -> ProLabBlueprint | None:
        return None

