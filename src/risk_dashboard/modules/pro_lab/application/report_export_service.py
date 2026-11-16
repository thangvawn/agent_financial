from __future__ import annotations

from risk_dashboard.modules.analytics_monitoring.application.emitter import emit_product_event
from risk_dashboard.modules.pro_lab.domain.entities import ProLabAuditLog, utc_now_iso
from risk_dashboard.modules.pro_lab.domain.ports import (
    ProLabAuditRepository,
    ProLabExperimentRepository,
)
from risk_dashboard.modules.pro_lab.infrastructure.repositories.sqlite import (
    new_pro_lab_audit_id,
)
from risk_dashboard.modules.pro_lab.schemas.responses import ProLabReportExportResponse
from risk_dashboard.modules.trust_safety.application.services import TrustSafetyService


class ExportExperimentReport:
    def __init__(self, experiments: ProLabExperimentRepository, audit: ProLabAuditRepository) -> None:
        self.experiments = experiments
        self.audit = audit
        self.trust = TrustSafetyService()

    def execute(self, *, user_id: str, experiment_id: str, surface: str = "pro") -> ProLabReportExportResponse:
        experiment = next((item for item in self.experiments.list_by_user(user_id=user_id) if item.experiment_id == experiment_id), None)
        if experiment is None:
            raise ValueError("Không tìm thấy experiment để export.")
        quality_state = "good" if experiment.review_status == "approved" else "low_confidence"
        presentation = self.trust.build_presentation(
            surface="pro_lab",
            topic=experiment.experiment_type,
            quality_state=quality_state,
            freshness_value=None,
            disclaimer=None,
        )
        lines = [
            f"# Pro Lab Report: {experiment.experiment_type}",
            "",
            f"- Experiment ID: {experiment.experiment_id}",
            f"- Blueprint ID: {experiment.blueprint_id or 'n/a'}",
            f"- Created at: {experiment.created_at}",
            f"- Review status: {experiment.review_status}",
            f"- Confidence label: {presentation.confidence_label}",
            "",
            "## What This Is",
            "",
            presentation.what_this_is,
            "",
            "## What This Is Not",
            "",
            presentation.what_this_is_not,
            "",
            "## Trust & Safety",
            "",
            f"- {presentation.disclaimer.title}: {presentation.disclaimer.short_text}",
        ]
        if presentation.risk_banner:
            lines.extend(["", f"- Risk banner: {presentation.risk_banner}"])
        lines.extend(["", "## Input", ""])
        for key, value in experiment.input_payload.items():
            lines.append(f"- {key}: {value}")
        lines.extend(["", "## Notebook Sections", ""])
        for section in experiment.output_payload.get("notebook_sections", []):
            lines.append(f"### {section.get('title', 'Section')}")
            lines.append(str(section.get("body", "")))
            lines.append("")
        caveats = experiment.output_payload.get("caveats", [])
        if caveats:
            lines.extend(["## Caveats", ""])
            for item in caveats:
                lines.append(f"- {item}")
        content = "\n".join(lines).strip()
        self.audit.save(
            ProLabAuditLog(
                audit_id=new_pro_lab_audit_id(),
                actor_id=user_id,
                surface=surface,
                action="export_report",
                target_type="experiment",
                target_id=experiment_id,
                metadata={"experiment_type": experiment.experiment_type},
            )
        )
        emit_product_event(
            event_name="pro_lab_report_exported",
            module="pro_lab",
            surface="pro_lab",
            user_id=user_id,
            properties={"experiment_id": experiment_id, "review_status": experiment.review_status},
        )
        self.trust.record_audit(
            actor_id=user_id,
            surface="pro_lab",
            topic=experiment.experiment_type,
            channel="report_export",
            risk_classes=tuple(
                label
                for label in (
                    "missing_disclaimer" if presentation.disclaimer_injected else "",
                    "model_hallucination" if experiment.review_status != "approved" else "",
                )
                if label
            ),
            route_decision="exported_pro_report",
            output_summary=experiment.experiment_id,
            disclaimer_injected=presentation.disclaimer_injected,
            confidence_label=presentation.confidence_label,
            escalation_action="review_before_external_use" if experiment.review_status != "approved" else None,
        )
        return ProLabReportExportResponse(
            export_id=experiment.experiment_id,
            filename=f"pro-lab-report-{experiment.experiment_id}.md",
            content_type="text/markdown",
            content=content,
            confidence_label=presentation.confidence_label,
            disclaimer_title=presentation.disclaimer.title,
            disclaimer_text=presentation.disclaimer.short_text,
            risk_banner=presentation.risk_banner,
            what_this_is=presentation.what_this_is,
            what_this_is_not=presentation.what_this_is_not,
            generated_at=utc_now_iso(),
        )

