from __future__ import annotations

from risk_dashboard.modules.analytics_monitoring.application.emitter import emit_product_event
from risk_dashboard.modules.pro_lab.domain.entities import ProLabAuditLog
from risk_dashboard.modules.pro_lab.domain.ports import (
    ProLabAuditRepository,
    ProLabBlueprintRepository,
)
from risk_dashboard.modules.pro_lab.infrastructure.repositories.sqlite import (
    new_pro_lab_audit_id,
)
from risk_dashboard.modules.pro_lab.schemas.responses import ProLabBlueprintCompareResponse


class CompareStrategyBlueprints:
    def __init__(self, blueprints: ProLabBlueprintRepository, audit: ProLabAuditRepository) -> None:
        self.blueprints = blueprints
        self.audit = audit

    def execute(
        self,
        *,
        user_id: str,
        left_id: str,
        right_id: str,
        surface: str = "pro",
    ) -> ProLabBlueprintCompareResponse:
        left = self.blueprints.get(blueprint_id=left_id)
        right = self.blueprints.get(blueprint_id=right_id)
        if left is None or right is None or left.user_id != user_id or right.user_id != user_id:
            raise ValueError("Không tìm thấy đủ hai blueprint để compare.")
        differences = [
            {"field": "benchmark", "left": left.benchmark, "right": right.benchmark},
            {"field": "rebalance_frequency", "left": left.rebalance_frequency, "right": right.rebalance_frequency},
            {"field": "risk_constraints", "left": left.risk_constraints, "right": right.risk_constraints},
            {"field": "asset_count", "left": str(len(left.asset_universe)), "right": str(len(right.asset_universe))},
            {"field": "status", "left": left.status, "right": right.status},
        ]
        self.audit.save(
            ProLabAuditLog(
                audit_id=new_pro_lab_audit_id(),
                actor_id=user_id,
                surface=surface,
                action="compare_blueprints",
                target_type="blueprint_compare",
                target_id=f"{left_id}:{right_id}",
                metadata={"left_id": left_id, "right_id": right_id},
            )
        )
        emit_product_event(
            event_name="pro_lab_blueprint_compared",
            module="pro_lab",
            surface="pro_lab",
            user_id=user_id,
            properties={"left_blueprint_id": left_id, "right_blueprint_id": right_id},
        )
        return ProLabBlueprintCompareResponse(
            left_blueprint_id=left_id,
            right_blueprint_id=right_id,
            summary="So sánh này để review benchmark, cadence, risk constraints và shape của asset universe; không phải để tuyên bố chiến lược nào thắng chắc.",
            differences=differences,
        )

