from __future__ import annotations

from dataclasses import replace

from risk_dashboard.modules.analytics_monitoring.application.emitter import emit_product_event
from risk_dashboard.modules.pro_lab.application.service_mappers import to_blueprint_response
from risk_dashboard.modules.pro_lab.domain.entities import (
    ProLabAuditLog,
    ProLabBlueprint,
    utc_now_iso,
)
from risk_dashboard.modules.pro_lab.domain.ports import (
    ProLabAuditRepository,
    ProLabBlueprintRepository,
)
from risk_dashboard.modules.pro_lab.infrastructure.repositories.sqlite import (
    new_pro_lab_audit_id,
    new_pro_lab_blueprint_id,
)
from risk_dashboard.modules.pro_lab.schemas.responses import ProLabBlueprintResponse


class SaveStrategyBlueprint:
    def __init__(self, blueprints: ProLabBlueprintRepository, audit: ProLabAuditRepository) -> None:
        self.blueprints = blueprints
        self.audit = audit

    def execute(
        self,
        *,
        user_id: str,
        name: str,
        objective: str,
        asset_universe: list[str],
        benchmark: str,
        rebalance_frequency: str,
        risk_constraints: str,
        assumptions_note: str | None,
        surface: str = "pro",
    ) -> ProLabBlueprintResponse:
        now = utc_now_iso()
        blueprint = ProLabBlueprint(
            blueprint_id=new_pro_lab_blueprint_id(),
            user_id=user_id,
            name=name.strip(),
            objective=objective.strip(),
            asset_universe=tuple(dict.fromkeys(item.upper().strip() for item in asset_universe if item.strip())),
            benchmark=benchmark.strip().upper(),
            rebalance_frequency=rebalance_frequency.strip(),
            risk_constraints=risk_constraints.strip(),
            assumptions_note=assumptions_note.strip() if assumptions_note else None,
            status="draft",
            created_at=now,
            updated_at=now,
        )
        saved = self.blueprints.save(blueprint)
        self.audit.save(
            ProLabAuditLog(
                audit_id=new_pro_lab_audit_id(),
                actor_id=user_id,
                surface=surface,
                action="save_blueprint",
                target_type="blueprint",
                target_id=saved.blueprint_id,
                metadata={"asset_count": len(saved.asset_universe), "benchmark": saved.benchmark},
            )
        )
        emit_product_event(
            event_name="pro_lab_blueprint_created",
            module="pro_lab",
            surface="pro_lab",
            user_id=user_id,
            properties={"blueprint_id": saved.blueprint_id, "benchmark": saved.benchmark},
        )
        return to_blueprint_response(saved)


class UpdateStrategyBlueprint:
    def __init__(self, blueprints: ProLabBlueprintRepository, audit: ProLabAuditRepository) -> None:
        self.blueprints = blueprints
        self.audit = audit

    def execute(
        self,
        *,
        blueprint_id: str,
        user_id: str,
        name: str | None,
        objective: str | None,
        asset_universe: list[str] | None,
        benchmark: str | None,
        rebalance_frequency: str | None,
        risk_constraints: str | None,
        assumptions_note: str | None,
        surface: str = "pro",
    ) -> ProLabBlueprintResponse:
        blueprint = self.blueprints.get(blueprint_id=blueprint_id)
        if blueprint is None or blueprint.user_id != user_id:
            raise ValueError("Không tìm thấy blueprint để cập nhật.")
        updated = replace(
            blueprint,
            name=name.strip() if name is not None else blueprint.name,
            objective=objective.strip() if objective is not None else blueprint.objective,
            asset_universe=(
                tuple(dict.fromkeys(item.upper().strip() for item in asset_universe if item.strip()))
                if asset_universe is not None
                else blueprint.asset_universe
            ),
            benchmark=benchmark.strip().upper() if benchmark is not None else blueprint.benchmark,
            rebalance_frequency=rebalance_frequency.strip() if rebalance_frequency is not None else blueprint.rebalance_frequency,
            risk_constraints=risk_constraints.strip() if risk_constraints is not None else blueprint.risk_constraints,
            assumptions_note=assumptions_note.strip() if assumptions_note is not None else blueprint.assumptions_note,
            updated_at=utc_now_iso(),
        )
        saved = self.blueprints.save(updated)
        self.audit.save(
            ProLabAuditLog(
                audit_id=new_pro_lab_audit_id(),
                actor_id=user_id,
                surface=surface,
                action="update_blueprint",
                target_type="blueprint",
                target_id=saved.blueprint_id,
                metadata={"status": saved.status},
            )
        )
        emit_product_event(
            event_name="pro_lab_blueprint_updated",
            module="pro_lab",
            surface="pro_lab",
            user_id=user_id,
            properties={"blueprint_id": saved.blueprint_id, "status": saved.status},
        )
        return to_blueprint_response(saved)


class ArchiveStrategyBlueprint:
    def __init__(self, blueprints: ProLabBlueprintRepository, audit: ProLabAuditRepository) -> None:
        self.blueprints = blueprints
        self.audit = audit

    def execute(self, *, blueprint_id: str, user_id: str, surface: str = "pro") -> ProLabBlueprintResponse:
        blueprint = self.blueprints.get(blueprint_id=blueprint_id)
        if blueprint is None or blueprint.user_id != user_id:
            raise ValueError("Không tìm thấy blueprint để archive.")
        archived = replace(blueprint, status="archived", updated_at=utc_now_iso())
        saved = self.blueprints.save(archived)
        self.audit.save(
            ProLabAuditLog(
                audit_id=new_pro_lab_audit_id(),
                actor_id=user_id,
                surface=surface,
                action="archive_blueprint",
                target_type="blueprint",
                target_id=saved.blueprint_id,
                metadata={"status": saved.status},
            )
        )
        emit_product_event(
            event_name="pro_lab_blueprint_archived",
            module="pro_lab",
            surface="pro_lab",
            user_id=user_id,
            properties={"blueprint_id": saved.blueprint_id},
        )
        return to_blueprint_response(saved)
