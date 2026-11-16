from __future__ import annotations

from risk_dashboard.modules.analytics_monitoring.application.emitter import emit_product_event
from risk_dashboard.modules.pro_lab.application.service_mappers import (
    _to_run_response,
    to_experiment_response,
)
from risk_dashboard.modules.pro_lab.domain.entities import ProLabAuditLog
from risk_dashboard.modules.pro_lab.domain.ports import (
    ProLabAuditRepository,
    ProLabExperimentRepository,
    ProLabExperimentRunRepository,
)
from risk_dashboard.modules.pro_lab.infrastructure.repositories.sqlite import (
    new_pro_lab_audit_id,
)
from risk_dashboard.modules.pro_lab.schemas.responses import (
    ProLabAccessTokenResponse,
    ProLabAuditResponse,
    ProLabExperimentResponse,
    ProLabExperimentRunResponse,
    ProLabSessionListResponse,
    ProLabSessionResponse,
)
from risk_dashboard.platform.security.access_control import (
    SqliteAccessControlRepository,
    issue_token_for_actor,
)


class ListAuditLogs:
    def __init__(self, audit: ProLabAuditRepository) -> None:
        self.audit = audit

    def execute(self) -> list[ProLabAuditResponse]:
        return [
            ProLabAuditResponse(
                audit_id=item.audit_id,
                actor_id=item.actor_id,
                surface=item.surface,
                action=item.action,
                target_type=item.target_type,
                target_id=item.target_id,
                metadata=item.metadata,
                created_at=item.created_at,
            )
            for item in self.audit.list_all()
        ]


class ListProLabSessions:
    def __init__(self, access_control: SqliteAccessControlRepository) -> None:
        self.access_control = access_control

    def execute(self, *, actor_id: str, current_token_id: str | None = None) -> ProLabSessionListResponse:
        sessions = [
            ProLabSessionResponse(
                token_id=item.token_id,
                actor_id=item.actor_id,
                role=item.role,
                status=item.status,
                scopes=list(item.scopes),
                created_at=item.created_at,
                expires_at=item.expires_at,
                is_current=item.token_id == current_token_id,
            )
            for item in self.access_control.list_tokens(actor_id=actor_id)
        ]
        return ProLabSessionListResponse(actor_id=actor_id, current_token_id=current_token_id, sessions=sessions)


class RevokeProLabSession:
    def __init__(self, access_control: SqliteAccessControlRepository, audit: ProLabAuditRepository) -> None:
        self.access_control = access_control
        self.audit = audit

    def execute(self, *, actor_id: str, token_id: str, revoked_by: str, surface: str = "pro") -> ProLabSessionResponse:
        token = self.access_control.get_token(token_id=token_id)
        if token is None or token.actor_id != actor_id:
            raise ValueError("Không tìm thấy session/token để revoke.")
        revoked = self.access_control.revoke_token(token_id=token_id)
        if revoked is None:
            raise ValueError("Không thể revoke token.")
        self.audit.save(
            ProLabAuditLog(
                audit_id=new_pro_lab_audit_id(),
                actor_id=revoked_by,
                surface=surface,
                action="revoke_session",
                target_type="access_token",
                target_id=token_id,
                metadata={"session_owner": actor_id, "role": revoked.role},
            )
        )
        emit_product_event(
            event_name="pro_lab_session_revoked",
            module="pro_lab",
            surface="pro_lab",
            user_id=actor_id,
            properties={"token_id": token_id},
        )
        return ProLabSessionResponse(
            token_id=revoked.token_id,
            actor_id=revoked.actor_id,
            role=revoked.role,
            status=revoked.status,
            scopes=list(revoked.scopes),
            created_at=revoked.created_at,
            expires_at=revoked.expires_at,
            is_current=False,
        )


class ReviewProLabExperiment:
    def __init__(self, experiments: ProLabExperimentRepository, audit: ProLabAuditRepository) -> None:
        self.experiments = experiments
        self.audit = audit

    def execute(
        self,
        *,
        experiment_id: str,
        review_status: str,
        review_notes: str | None,
        reviewer_id: str,
        surface: str = "admin",
    ) -> ProLabExperimentResponse:
        normalized = review_status.strip().lower()
        if normalized not in {"approved", "needs_changes", "rejected"}:
            raise ValueError("review_status phải là approved, needs_changes hoặc rejected.")
        reviewed = self.experiments.review(
            experiment_id=experiment_id,
            review_status=normalized,
            review_notes=review_notes.strip() if review_notes else None,
            reviewer_id=reviewer_id,
        )
        if reviewed is None:
            raise ValueError("Không tìm thấy experiment để review.")
        self.audit.save(
            ProLabAuditLog(
                audit_id=new_pro_lab_audit_id(),
                actor_id=reviewer_id,
                surface=surface,
                action="review_experiment",
                target_type="experiment",
                target_id=experiment_id,
                metadata={"review_status": normalized},
            )
        )
        emit_product_event(
            event_name="pro_lab_admin_review_completed",
            module="pro_lab",
            surface="pro_lab_admin",
            user_id=reviewer_id,
            properties={"experiment_id": experiment_id, "review_status": normalized},
        )
        return to_experiment_response(reviewed)


class IssueProLabAccessToken:
    def execute(self, *, actor_id: str, role: str) -> ProLabAccessTokenResponse:
        token = issue_token_for_actor(actor_id=actor_id, role=role)
        return ProLabAccessTokenResponse(
            actor_id=token.actor_id,
            role=token.role,
            access_token=token.token_id,
            scopes=list(token.scopes),
            expires_at=token.expires_at,
        )


class GetProLabRun:
    def __init__(self, runs: ProLabExperimentRunRepository) -> None:
        self.runs = runs

    def execute(self, *, run_id: str, user_id: str, include_all: bool = False) -> ProLabExperimentRunResponse:
        run = self.runs.get(run_id=run_id)
        if run is None:
            raise ValueError("Không tìm thấy experiment run.")
        if not include_all and run.user_id != user_id:
            raise PermissionError("Token không được phép xem run này.")
        return _to_run_response(run)


class ListProLabRuns:
    def __init__(self, runs: ProLabExperimentRunRepository) -> None:
        self.runs = runs

    def execute(self, *, user_id: str | None = None) -> list[ProLabExperimentRunResponse]:
        items = self.runs.list_by_user(user_id=user_id) if user_id else self.runs.list_all()
        return [_to_run_response(item) for item in items]
