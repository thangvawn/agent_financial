from __future__ import annotations

from risk_dashboard.modules.analytics_monitoring.application.emitter import emit_product_event
from risk_dashboard.modules.pro_lab.application.service_mappers import to_experiment_response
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


class RunScenarioLab:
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
        scenario_preset: str,
        usd_vnd_rate: float | None,
        sbv_interest_rate_pct: float | None,
        surface: str = "pro",
    ) -> ProLabExperimentResponse:
        blueprint = self.blueprints.get(blueprint_id=blueprint_id)
        if blueprint is None or blueprint.user_id != user_id:
            raise ValueError("Không tìm thấy blueprint cho user này.")
        note = self._build_scenario_note(
            scenario_preset=scenario_preset,
            usd_vnd_rate=usd_vnd_rate,
            sbv_interest_rate_pct=sbv_interest_rate_pct,
        )
        experiment = ProLabExperiment(
            experiment_id=new_pro_lab_experiment_id(),
            user_id=user_id,
            blueprint_id=blueprint_id,
            experiment_type="scenario_lab",
            status="completed",
            input_payload={"scenario_preset": scenario_preset, "usd_vnd_rate": usd_vnd_rate, "sbv_interest_rate_pct": sbv_interest_rate_pct},
            output_payload={
                "notebook_sections": [
                    {"title": "Objective", "body": blueprint.objective},
                    {"title": "Scenario setup", "body": note["setup"]},
                    {"title": "Why it matters", "body": note["why_it_matters"]},
                    {"title": "What to review", "body": note["what_to_review"]},
                ],
                "caveats": [
                    "Scenario lab để hiểu độ nhạy, không phải dự báo chắc chắn.",
                    "Nếu muốn advisory-style output, không nên dùng Pro Lab như retail signal engine.",
                ],
            },
        )
        self.experiments.save(experiment)
        self.audit.save(
            ProLabAuditLog(
                audit_id=new_pro_lab_audit_id(),
                actor_id=user_id,
                surface=surface,
                action="run_scenario_lab",
                target_type="experiment",
                target_id=experiment.experiment_id,
                metadata=experiment.input_payload,
            )
        )
        emit_product_event(
            event_name="pro_lab_experiment_run",
            module="pro_lab",
            surface="pro_lab",
            user_id=user_id,
            properties={"experiment_id": experiment.experiment_id, "scenario_type": scenario_preset},
        )
        return to_experiment_response(experiment)

    def _build_scenario_note(self, *, scenario_preset: str, usd_vnd_rate: float | None, sbv_interest_rate_pct: float | None) -> dict[str, str]:
        if scenario_preset == "fx_stress":
            return {
                "setup": f"FX stress với USD/VND {usd_vnd_rate or 'không override'} và focus vào mức nhạy đa tiền tệ.",
                "why_it_matters": "Kịch bản này hữu ích khi blueprint nhạy với chi phí vốn, remittance hoặc earnings translation.",
                "what_to_review": "Review benchmark, concentration và giả định thanh khoản trước khi đọc kết quả quá mạnh tay.",
            }
        if scenario_preset == "rate_hike":
            return {
                "setup": f"Rate hike với SBV policy rate {sbv_interest_rate_pct or 'không override'}%.",
                "why_it_matters": "Kịch bản này giúp xem chiến lược nhạy thế nào với chi phí vốn và compressing valuations.",
                "what_to_review": "Review drawdown tolerance, leverage-sensitive tickers và benchmark spread.",
            }
        return {
            "setup": "Risk-off preset để mô phỏng môi trường thận trọng hơn bình thường.",
            "why_it_matters": "Phù hợp khi user muốn nhìn chiến lược dưới áp lực thanh khoản và tâm lý risk-off.",
            "what_to_review": "Xem lại diversification, benchmark và cadence rebalance.",
        }

