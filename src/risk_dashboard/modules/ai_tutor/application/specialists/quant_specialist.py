"""Quant specialist coordinating tool grants, verified metrics, and educational synthesis."""

from __future__ import annotations

import json
import logging
from typing import Any
from uuid import uuid4

from risk_dashboard.modules.agentic_core.application.tool_grants import resolve_grant
from risk_dashboard.modules.agentic_core.domain.tools import ToolGrant
from risk_dashboard.modules.agentic_core.schemas.envelope import TrustedExecutionEnvelope
from risk_dashboard.modules.ai_tutor.application.specialists.quant_templates import (
    build_model_report_answer,
    build_risk_metrics_answer,
    build_unauthorized_quant_response,
    extract_quant_symbol,
)
from risk_dashboard.modules.ai_tutor.infrastructure.adapters.quant_adapter import (
    QuantModelReportTool,
    QuantRiskMetricsTool,
    QuantVarSummaryTool,
)
from risk_dashboard.modules.ai_tutor.schemas.conversation import (
    CitationRef,
    NumericClaimRef,
    ToolCallRef,
)
from risk_dashboard.platform.ai_runtime.contracts import ModelMessage, ModelSettings, ModelTask
from risk_dashboard.platform.ai_runtime.factory import get_default_provider
from risk_dashboard.platform.ai_runtime.provider import LLMProvider

logger = logging.getLogger(__name__)


class QuantSpecialist:
    """Specialist for educational quantitative risk metrics and model validation reports."""

    def __init__(
        self,
        risk_tool: QuantRiskMetricsTool | None = None,
        var_tool: QuantVarSummaryTool | None = None,
        model_tool: QuantModelReportTool | None = None,
        provider: LLMProvider | None = None,
    ) -> None:
        self.risk_tool = risk_tool or QuantRiskMetricsTool()
        self.var_tool = var_tool or QuantVarSummaryTool()
        self.model_tool = model_tool or QuantModelReportTool()
        self.provider = provider

    def _get_provider(self) -> LLMProvider | None:
        if self.provider is not None:
            return self.provider
        try:
            return get_default_provider()
        except Exception:
            return None

    async def _generate_answer(self, task_type: str, system_prompt: str, payload: dict[str, Any], cid: str) -> str | None:
        provider = self._get_provider()
        if provider is None:
            return None
        try:
            task = ModelTask(
                task_type=task_type,
                system_instructions_ref=f"{task_type}_v1",
                messages=(
                    ModelMessage(role="system", content=system_prompt),
                    ModelMessage(role="user", content=json.dumps(payload, ensure_ascii=False)),
                ),
                settings=ModelSettings(temperature=0.2, response_format="text"),
                correlation_id=cid,
                deadline_seconds=15.0,
            )
            res = await provider.generate(task)
            return res.text if res and res.text else None
        except Exception as exc:
            logger.warning("Quant LLM generation failed (%s), using deterministic template: %s", task_type, exc)
            return None

    async def handle(
        self,
        *,
        intent: str,
        user_query: str,
        resource_id: str | None = None,
        envelope: TrustedExecutionEnvelope | None = None,
        grant: ToolGrant | None = None,
    ) -> dict[str, Any]:
        del intent
        lowered = user_query.lower()
        is_model = "mô hình" in lowered or "benchmark" in lowered or "report" in lowered
        is_macro_var = "macro" in lowered or "hệ phương trình" in lowered
        target_tool = self.model_tool if is_model else (self.var_tool if is_macro_var else self.risk_tool)

        active_grant = grant
        if active_grant is None and envelope is not None:
            active_grant = resolve_grant(envelope, target_tool.manifest)
        if active_grant is None:
            return build_unauthorized_quant_response(target_tool.manifest.tool_id)

        cid = envelope.run_id if envelope else f"quant_{uuid4().hex[:8]}"
        if is_model:
            return await self._handle_model_report(active_grant, user_query, cid)
        return await self._handle_risk_metrics(active_grant, user_query, resource_id, cid)

    async def _handle_model_report(self, grant: ToolGrant, user_query: str, cid: str) -> dict[str, Any]:
        rep_ev = await self.model_tool.execute(grant)
        auc = rep_ev.get("validation_auc", "0.7224")
        sharpe = rep_ev.get("sharpe_ratio", "1.18")
        as_of = rep_ev.get("as_of", "sample_benchmark")
        data_mode = rep_ev.get("data_mode", "verified_manifest")

        numeric_claims = (
            NumericClaimRef(claim_id="auc_metric", statement=f"Chỉ số AUC 1m đạt {auc}.", value=auc, unit="", evidence_ref="validation_auc"),
            NumericClaimRef(claim_id="sharpe_metric", statement=f"Hệ số Sharpe tham chiếu đạt {sharpe}.", value=sharpe, unit="", evidence_ref="sharpe_ratio"),
        )
        system_prompt = (
            "Bạn là AI Chuyên gia Định lượng của Northstar Finance Lab (mục đích giáo dục). "
            "Xưng 'mình', gọi người dùng là 'bạn'. Giải thích chỉ số từ manifest thật một cách trung thực, "
            "nêu rõ giới hạn và tuyệt đối không khuyến nghị mua bán."
        )
        answer = await self._generate_answer("ai_tutor_quant_model_explanation", system_prompt, {"question": user_query, "model_metrics": rep_ev}, cid)
        if not answer:
            answer = build_model_report_answer(rep_ev)

        return {
            "answer": answer,
            "citations": (CitationRef(source_type="quant", source_id="quant_research", label=f"Manifest kiểm định ({data_mode}, chốt {as_of})"),),
            "numeric_claims": numeric_claims,
            "evidence": rep_ev,
            "assumptions": (f"Nguồn chỉ số: {data_mode} (chốt {as_of}).", "Sharpe là benchmark minh họa học tập."),
            "limitations": ("Hiệu suất kiểm định quá khứ không đại diện cho lợi nhuận tương lai.",),
            "check_question": "Theo bạn, vì sao cần đọc cả AUC lẫn Brier Score khi đánh giá mô hình rủi ro?",
            "next_action": "Mở Quanta Docs hoặc Simulation Lab để kiểm tra độ nhạy tham số.",
            "tool_calls": (ToolCallRef(tool_name=self.model_tool.manifest.tool_id, status="success", summary="Đã trích xuất manifest kiểm định mô hình"),),
        }

    async def _handle_risk_metrics(self, grant: ToolGrant, user_query: str, resource_id: str | None, cid: str) -> dict[str, Any]:
        symbol = extract_quant_symbol(user_query, resource_id)
        try:
            risk_ev = await self.risk_tool.execute(grant, symbol=symbol)
        except TypeError:
            risk_ev = await self.risk_tool.execute(grant)

        var_val = risk_ev.get("var_95", "0.0245")
        cvar_val = risk_ev.get("cvar_95", "0.0382")
        as_of = risk_ev.get("as_of", "sample_benchmark")
        data_mode = risk_ev.get("data_mode", "educational_sample_fallback")
        resolved_sym = risk_ev.get("symbol", symbol)

        numeric_claims = (
            NumericClaimRef(claim_id="var_claim", statement=f"VaR 95% 1 ngày của {resolved_sym} là {var_val}.", value=var_val, unit="", evidence_ref="var_95"),
            NumericClaimRef(claim_id="cvar_claim", statement=f"CVaR 95% 1 ngày của {resolved_sym} là {cvar_val}.", value=cvar_val, unit="", evidence_ref="cvar_95"),
        )
        system_prompt = (
            "Bạn là AI Chuyên gia Quản trị Rủi ro Định lượng của Northstar Finance Lab (mục đích giáo dục). "
            "Xưng 'mình', gọi người dùng là 'bạn'. Trình bày VaR, CVaR và Monte Carlo dựa đúng số liệu trong ngữ cảnh, "
            "nêu rõ nguồn dữ liệu và không khuyến nghị giao dịch."
        )
        answer = await self._generate_answer("ai_tutor_quant_risk_explanation", system_prompt, {"question": user_query, "risk_metrics": risk_ev}, cid)
        if not answer:
            answer = build_risk_metrics_answer(risk_ev)

        return {
            "answer": answer,
            "citations": (CitationRef(source_type="quant", source_id="quant_engine", label=f"Chuỗi lợi suất {resolved_sym} ({data_mode}, chốt {as_of})"),),
            "numeric_claims": numeric_claims,
            "evidence": risk_ev,
            "assumptions": (f"Chuỗi dữ liệu {resolved_sym}: {data_mode}, chốt {as_of}.", "Mức tin cậy 95%, khung nắm giữ 1 ngày."),
            "limitations": ("VaR lịch sử có thể đánh giá thấp rủi ro khi thị trường xuất hiện cú sốc cấu trúc mới.",),
            "check_question": "Theo bạn, trong giai đoạn thị trường biến động mạnh thì VaR hay CVaR phản ánh rủi ro đuôi tốt hơn?",
            "next_action": "Kiểm tra phân phối lợi suất và drawdown trong Simulation Lab.",
            "tool_calls": (ToolCallRef(tool_name=self.risk_tool.manifest.tool_id, status="success", summary=f"Đã tính VaR và CVaR cho {resolved_sym}"),),
        }
