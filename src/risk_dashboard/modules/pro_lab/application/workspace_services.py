from __future__ import annotations

import os

from risk_dashboard.modules.analytics_monitoring.application.emitter import emit_product_event
from risk_dashboard.modules.home_onboarding.infrastructure.repositories.sqlite import (
    SqliteOnboardingProfileRepository,
)
from risk_dashboard.modules.pro_lab.application.service_mappers import (
    _to_workspace_state_response,
    is_pro_lab_local_test_open,
    to_blueprint_response,
    to_experiment_response,
)
from risk_dashboard.modules.pro_lab.domain.entities import (
    ProLabAuditLog,
    ProLabBlueprint,
    ProLabExperiment,
    ProLabWorkspaceState,
    utc_now_iso,
)
from risk_dashboard.modules.pro_lab.domain.ports import (
    ProLabAuditRepository,
    ProLabBlueprintRepository,
    ProLabExperimentRepository,
    ProLabWorkspaceStateRepository,
)
from risk_dashboard.modules.pro_lab.infrastructure.repositories.sqlite import (
    new_pro_lab_audit_id,
    new_pro_lab_workspace_id,
)
from risk_dashboard.modules.pro_lab.schemas.responses import (
    ProLabBlueprintResponse,
    ProLabExperimentResponse,
    ProLabTeaserResponse,
    ProLabWorkspaceResponse,
    ProLabWorkspaceStateResponse,
)

_WORKSPACE_CAPABILITY_CARDS = [
    {"id": "strategy_copilot", "title": "Strategy Copilot", "summary": "Nhập ý tưởng bằng ngôn ngữ tự nhiên rồi chuyển thành giả thuyết, universe, tín hiệu và validation queue."},
    {"id": "swarm_committee", "title": "Swarm Committee", "summary": "Strategist, quant, risk và execution review cùng một blueprint trước khi backtest hoặc export memo."},
    {"id": "validation_lab", "title": "Validation Lab", "summary": "Chuẩn bị walk-forward, Monte Carlo, transaction-cost và fail conditions trước khi scale strategy."},
    {"id": "optimizer_lab", "title": "Optimizer Lab", "summary": "Tạo allocation draft theo risk budget, max weight, rebalance band và constraint checks."},
    {"id": "export_lab", "title": "Export Lab", "summary": "Xuất strategy skeleton, markdown runbook và checklist để bạn dùng tiếp trong workflow riêng."},
    {"id": "journal_lab", "title": "Journal Lab", "summary": "Đọc nhật ký paper/live để phát hiện rule break, FOMO, oversize và process drift."},
    {"id": "strategy_blueprint", "title": "Strategy Blueprint", "summary": "Bắt đầu từ hypothesis và constraints, không bắt đầu từ tín hiệu mua bán."},
    {"id": "scenario_lab", "title": "Scenario Lab", "summary": "Stress-test giả định vĩ mô để hiểu độ nhạy thay vì đoán tương lai chắc chắn."},
    {"id": "backtest_lab", "title": "Backtest Lab", "summary": "Notebook-style output với benchmark và caveat-first reporting."},
]


class GetProLabTeaser:
    def execute(self, *, session_id: str | None = None) -> ProLabTeaserResponse:
        profile = SqliteOnboardingProfileRepository().get(session_id) if session_id else None
        local_test_open = is_pro_lab_local_test_open()
        enabled = bool(os.getenv("PRO_LAB_KEY", "").strip() or os.getenv("ADMIN_TRADING_LAB_KEY", "").strip() or local_test_open)
        pro_eligible = True if local_test_open else bool(profile.pro_eligible) if profile is not None else False
        return ProLabTeaserResponse(
            enabled=enabled,
            pro_eligible=pro_eligible,
            access_mode="local_test_open" if local_test_open else "premium_or_internal",
            positioning="Structured research workspace for serious users; not a retail signal feed.",
            public_boundary=[
                "Learn Hub and BCTC Lab remain the retail-safe surfaces.",
                "Pro Lab is separated so new users are not forced into backtests or strategy complexity.",
            ],
            pro_capabilities=[
                "Natural-language strategy draft",
                "Swarm committee review",
                "Walk-forward + Monte Carlo validation",
                "Risk-budget optimizer",
                "Data source router",
                "Strategy code export",
                "Shadow account journal review",
                "Strategy blueprint",
                "Benchmark studio",
                "Scenario lab",
                "Backtest lab with caveats",
                "Notebook-style experiment output",
            ],
            admin_capabilities=[
                "Experiment log",
                "Audit trail",
                "Internal trading-lab chat",
                "Admin-only strategy design endpoint",
            ],
        )


class GetProLabWorkspace:
    def __init__(self, blueprints: ProLabBlueprintRepository, experiments: ProLabExperimentRepository) -> None:
        self.blueprints = blueprints
        self.experiments = experiments

    def execute(self, *, user_id: str) -> ProLabWorkspaceResponse:
        blueprints = [self._to_blueprint(item) for item in self.blueprints.list_by_user(user_id=user_id)]
        experiments = [self._to_experiment(item) for item in self.experiments.list_by_user(user_id=user_id)]
        emit_product_event(
            event_name="pro_lab_workspace_viewed",
            module="pro_lab",
            surface="pro_lab",
            user_id=user_id,
            properties={"blueprint_count": len(blueprints), "experiment_count": len(experiments)},
        )
        return ProLabWorkspaceResponse(
            enabled=bool(os.getenv("PRO_LAB_KEY", "").strip() or is_pro_lab_local_test_open()),
            access_mode="pro",
            workspace_title="Pro Lab Workspace",
            workspace_summary="Workspace cá nhân để biến ý tưởng trading thành blueprint, swarm review, optimizer, validation, export và journal review trong một luồng làm việc.",
            blueprints=blueprints,
            experiments=experiments,
            capability_cards=list(_WORKSPACE_CAPABILITY_CARDS),
        )

    def _to_blueprint(self, item: ProLabBlueprint) -> ProLabBlueprintResponse:
        return to_blueprint_response(item)

    def _to_experiment(self, item: ProLabExperiment) -> ProLabExperimentResponse:
        return to_experiment_response(item)


class GetProLabWorkspaceState:
    def __init__(self, workspaces: ProLabWorkspaceStateRepository) -> None:
        self.workspaces = workspaces

    def execute(self, *, user_id: str) -> ProLabWorkspaceStateResponse:
        state = self.workspaces.get(user_id=user_id)
        if state is None:
            state = self.workspaces.save(
                ProLabWorkspaceState(
                    workspace_id=new_pro_lab_workspace_id(),
                    user_id=user_id,
                    active_page="overview",
                    open_panels=("catalog", "experiments"),
                    selected_blueprint_id=None,
                    selected_experiment_id=None,
                    layout={"density": "comfortable", "right_panel": "run_details"},
                    notes=None,
                )
            )
        return _to_workspace_state_response(state)


class SaveProLabWorkspaceState:
    def __init__(self, workspaces: ProLabWorkspaceStateRepository, audit: ProLabAuditRepository) -> None:
        self.workspaces = workspaces
        self.audit = audit

    def execute(
        self,
        *,
        user_id: str,
        active_page: str,
        open_panels: list[str],
        selected_blueprint_id: str | None,
        selected_experiment_id: str | None,
        layout: dict[str, object],
        notes: str | None,
        surface: str = "pro",
    ) -> ProLabWorkspaceStateResponse:
        current = self.workspaces.get(user_id=user_id)
        state = ProLabWorkspaceState(
            workspace_id=current.workspace_id if current else new_pro_lab_workspace_id(),
            user_id=user_id,
            active_page=active_page,
            open_panels=tuple(dict.fromkeys(item.strip() for item in open_panels if item.strip())),
            selected_blueprint_id=selected_blueprint_id,
            selected_experiment_id=selected_experiment_id,
            layout=layout,
            notes=notes.strip() if notes else None,
            version=current.version if current else 1,
            updated_at=utc_now_iso(),
        )
        saved = self.workspaces.save(state)
        self.audit.save(
            ProLabAuditLog(
                audit_id=new_pro_lab_audit_id(),
                actor_id=user_id,
                surface=surface,
                action="save_workspace_state",
                target_type="workspace",
                target_id=saved.workspace_id,
                metadata={"active_page": saved.active_page, "version": saved.version},
            )
        )
        return _to_workspace_state_response(saved)

