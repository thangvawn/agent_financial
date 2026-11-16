from __future__ import annotations

from risk_dashboard.modules.analytics_monitoring.application.emitter import emit_product_event
from risk_dashboard.modules.pro_lab.application.service_mappers import _to_run_response
from risk_dashboard.modules.pro_lab.domain.entities import (
    ProLabAuditLog,
    ProLabExperiment,
    ProLabExperimentRun,
    utc_now_iso,
)
from risk_dashboard.modules.pro_lab.domain.ports import (
    ProLabAuditRepository,
    ProLabBlueprintRepository,
    ProLabExperimentRepository,
    ProLabExperimentRunRepository,
)
from risk_dashboard.modules.pro_lab.infrastructure.repositories.sqlite import (
    new_pro_lab_audit_id,
    new_pro_lab_experiment_id,
    new_pro_lab_run_id,
)
from risk_dashboard.modules.pro_lab.providers.registry import ProLabProviderRegistry
from risk_dashboard.modules.pro_lab.schemas.responses import (
    ProLabCatalogResponse,
    ProLabCommandResponse,
    ProLabExperimentRunResponse,
    ProLabProviderResponse,
)


class GetProLabCatalog:
    def __init__(self, registry: ProLabProviderRegistry | None = None) -> None:
        self.registry = registry or ProLabProviderRegistry()

    def execute(self, *, include_private: bool = False) -> ProLabCatalogResponse:
        providers = [
            ProLabProviderResponse(
                provider_id=provider.provider_id,
                label=provider.label,
                category=provider.category,
                description=provider.description,
                enabled=provider.enabled,
                guardrails=list(provider.guardrails),
                commands=[
                    ProLabCommandResponse(
                        command_id=cmd.command_id,
                        label=cmd.label,
                        description=cmd.description,
                        input_schema=cmd.input_schema,
                        output_schema=cmd.output_schema,
                        risk_level=cmd.risk_level,
                        async_supported=cmd.async_supported,
                        requires_review=cmd.requires_review,
                        public_allowed=cmd.public_allowed,
                        private_only=cmd.private_only,
                    )
                    for cmd in provider.commands
                ],
            )
            for provider in self.registry.list(include_private=include_private)
        ]
        return ProLabCatalogResponse(
            providers=providers,
            private_capabilities_visible=include_private,
            guardrail_summary=[
                "Pro Lab is research/control-plane only, not a public buy/sell signal surface.",
                "Private auto/copy trading commands never place live orders in this MVP.",
                "Critical-risk commands require manual review and audit trail.",
            ],
        )


class RunProLabCommand:
    def __init__(
        self,
        blueprints: ProLabBlueprintRepository,
        experiments: ProLabExperimentRepository,
        runs: ProLabExperimentRunRepository,
        audit: ProLabAuditRepository,
        registry: ProLabProviderRegistry | None = None,
    ) -> None:
        self.blueprints = blueprints
        self.experiments = experiments
        self.runs = runs
        self.audit = audit
        self.registry = registry or ProLabProviderRegistry()

    def execute(
        self,
        *,
        user_id: str,
        provider_id: str,
        command_id: str,
        blueprint_id: str | None,
        input_payload: dict[str, object],
        include_private: bool = False,
        surface: str = "pro",
    ) -> ProLabExperimentRunResponse:
        blueprint = self.blueprints.get(blueprint_id=blueprint_id) if blueprint_id else None
        if blueprint_id and (blueprint is None or blueprint.user_id != user_id):
            raise ValueError("Không tìm thấy blueprint cho user này.")
        provider, command = self.registry.get_command(
            provider_id=provider_id,
            command_id=command_id,
            include_private=include_private,
        )
        result = self.registry.execute(
            provider_id=provider.provider_id,
            command_id=command.command_id,
            input_payload=input_payload,
            blueprint=blueprint,
            include_private=include_private,
        )
        experiment = ProLabExperiment(
            experiment_id=new_pro_lab_experiment_id(),
            user_id=user_id,
            blueprint_id=blueprint_id,
            experiment_type=f"{provider.provider_id}:{command.command_id}",
            status=result.status,
            input_payload={"provider_id": provider.provider_id, "command_id": command.command_id, **input_payload},
            output_payload={
                **result.output_payload,
                "notebook_sections": (
                    result.output_payload.get("notebook_sections")
                    or result.output_payload.get("report_sections")
                    or [{"title": "Command output", "body": "Structured payload is available in the run output."}]
                ),
                "caveats": result.output_payload.get("caveats", []),
                "safety_flags": list(result.safety_flags),
                "data_freshness": result.data_freshness,
            },
            review_status="pending_review" if command.requires_review else "approved",
        )
        self.experiments.save(experiment)
        now = utc_now_iso()
        saved = self.runs.save(
            ProLabExperimentRun(
                run_id=new_pro_lab_run_id(),
                user_id=user_id,
                experiment_id=experiment.experiment_id,
                blueprint_id=blueprint_id,
                provider_id=provider.provider_id,
                command_id=command.command_id,
                status=result.status,
                input_payload=input_payload,
                output_payload=result.output_payload,
                logs=result.logs,
                progress_pct=result.progress_pct,
                safety_flags=result.safety_flags,
                data_freshness=result.data_freshness,
                created_at=now,
                completed_at=now,
            )
        )
        meta = {
            "experiment_id": experiment.experiment_id,
            "provider_id": provider.provider_id,
            "command_id": command.command_id,
            "risk_level": command.risk_level,
            "private_only": command.private_only,
        }
        self.audit.save(
            ProLabAuditLog(
                audit_id=new_pro_lab_audit_id(),
                actor_id=user_id,
                surface=surface,
                action="run_provider_command",
                target_type="experiment_run",
                target_id=saved.run_id,
                metadata=meta,
            )
        )
        emit_product_event(
            event_name="pro_lab_provider_command_run",
            module="pro_lab",
            surface="pro_lab",
            user_id=user_id,
            properties={"run_id": saved.run_id, **{k: meta[k] for k in ("provider_id", "command_id", "risk_level", "private_only")}},
        )
        return _to_run_response(saved)
