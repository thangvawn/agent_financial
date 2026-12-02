from __future__ import annotations

from risk_dashboard.engines.quant.backtest_validation import validate_backtest_window
from risk_dashboard.modules.analytics_monitoring.application.emitter import emit_product_event
from risk_dashboard.modules.pro_lab.application.service_mappers import (
    _build_offline_backtest_result,
    _format_metric,
    _format_pct,
    _last_equity_value,
    _parse_iso_date,
    _strategy_config_from_text,
    to_experiment_response,
)
from risk_dashboard.modules.pro_lab.domain.entities import (
    ProLabAuditLog,
    ProLabExperiment,
)
from risk_dashboard.modules.pro_lab.domain.ports import (
    ProLabAuditRepository,
    ProLabBlueprintRepository,
    ProLabExperimentRepository,
)
from risk_dashboard.modules.pro_lab.infrastructure.repositories.sqlite import (
    new_pro_lab_audit_id,
    new_pro_lab_experiment_id,
)
from risk_dashboard.modules.pro_lab.schemas.responses import ProLabExperimentResponse


class RunBacktestLab:
    def __init__(
        self,
        blueprints: ProLabBlueprintRepository,
        experiments: ProLabExperimentRepository,
        audit: ProLabAuditRepository,
    ) -> None:
        self.blueprints = blueprints
        self.experiments = experiments
        self.audit = audit

    def execute(
        self,
        *,
        user_id: str,
        blueprint_id: str,
        start_date: str,
        end_date: str,
        initial_capital: float,
        timeframe: str = "1d",
        commission_pct: float = 0.0,
        slippage_pct: float = 0.0,
        strategy_text: str | None = None,
        surface: str = "pro",
    ) -> ProLabExperimentResponse:
        blueprint = self.blueprints.get(blueprint_id=blueprint_id)
        if blueprint is None or blueprint.user_id != user_id:
            raise ValueError("Không tìm thấy blueprint cho user này.")
        start_day = _parse_iso_date(start_date, field_name="start_date")
        end_day = _parse_iso_date(end_date, field_name="end_date")
        timeframe = validate_backtest_window(start_day, end_day, timeframe)
        from risk_dashboard.modules.pro_lab.application import services as _services_facade

        try:
            result = _services_facade.run_vn_portfolio_backtest(
                list(blueprint.asset_universe),
                start_day,
                end_day,
                initial_capital,
                equal_weight=True,
                include_benchmark=True,
                strategy=_strategy_config_from_text(strategy_text),
                interval=timeframe,
            )
        except Exception as exc:
            result = _build_offline_backtest_result(
                tickers=list(blueprint.asset_universe),
                start_date=start_day,
                end_date=end_day,
                initial_capital=initial_capital,
                timeframe=timeframe,
                reason=str(exc),
            )
        result = {
            **result,
            "execution_costs": {"commission_pct": float(commission_pct), "slippage_pct": float(slippage_pct), "mode": "captured_for_research_context"},
            "strategy_text": strategy_text.strip() if strategy_text else None,
        }
        metrics, warnings = result.get("metrics", {}), result.get("warnings", [])
        final_value = _last_equity_value(result)
        total_ret, max_dd = metrics.get("total_return_pct"), metrics.get("max_drawdown_pct")
        sharpe = metrics.get("sharpe") or metrics.get("sharpe_ratio")
        experiment = ProLabExperiment(
            experiment_id=new_pro_lab_experiment_id(),
            user_id=user_id,
            blueprint_id=blueprint_id,
            experiment_type="backtest_lab",
            status="completed",
            input_payload={"start_date": start_date, "end_date": end_date, "initial_capital": initial_capital, "timeframe": timeframe, "commission_pct": commission_pct, "slippage_pct": slippage_pct, "strategy_text": strategy_text},
            output_payload={
                "notebook_sections": [
                    {"title": "Objective", "body": blueprint.objective},
                    {"title": "Setup", "body": f"Backtest chạy trên dữ liệu giá lịch sử {timeframe} từ {start_date} đến {end_date}, benchmark VN-Index khi tải được, danh mục equal-weight theo blueprint. Cost context: commission {commission_pct:.2f}%, slippage {slippage_pct:.2f}%."},
                    {"title": "Kết quả định lượng", "body": f"Final value: {_format_metric(final_value)}; total return: {_format_pct(total_ret)}; max drawdown: {_format_pct(max_dd)}; Sharpe: {_format_metric(sharpe)}."},
                    {"title": "Dữ liệu và cảnh báo", "body": f"Nguồn: {result.get('source', 'historical price feed')}. Warnings: {'; '.join(str(w) for w in warnings) if warnings else 'không có cảnh báo lớn từ engine.'}"},
                    {"title": "Caveat-first reading", "body": "Kết quả này là mô phỏng lịch sử để sinh viên đọc giả định, benchmark và drawdown; không phải dự báo hay khuyến nghị giao dịch."},
                ],
                "caveats": [
                    "Backtest hiện là buy-and-hold equal-weight trừ khi strategy text map được sang rule engine nội bộ; phí/trượt giá đang được ghi nhận như context nghiên cứu, chưa trừ trực tiếp khỏi mọi nhánh engine.",
                    "Không nên biến output này thành public marketing claim hay trade signal.",
                ],
                "engine_result": result,
            },
        )
        self.experiments.save(experiment)
        self.audit.save(ProLabAuditLog(audit_id=new_pro_lab_audit_id(), actor_id=user_id, surface=surface, action="run_backtest_lab", target_type="experiment", target_id=experiment.experiment_id, metadata=experiment.input_payload))
        emit_product_event(event_name="pro_lab_experiment_run", module="pro_lab", surface="pro_lab", user_id=user_id, properties={"experiment_id": experiment.experiment_id, "scenario_type": "backtest_lab"})
        return to_experiment_response(experiment)
