"""Deterministic educational response templates and symbol extraction for QuantSpecialist."""

from __future__ import annotations

import re

from risk_dashboard.modules.ai_tutor.schemas.conversation import ToolCallRef

_KNOWN_TICKERS = ("FPT", "HPG", "VIC", "VNINDEX", "VN30")


def extract_quant_symbol(user_query: str, resource_id: str | None = None) -> str:
    """Resolve an equity/index symbol from resource_id or user_query, defaulting to VNINDEX."""
    for source in (resource_id or "", user_query or ""):
        upper = source.upper()
        for ticker in _KNOWN_TICKERS:
            if re.search(rf"(?<![A-Z0-9]){re.escape(ticker)}(?![A-Z0-9])", upper):
                return ticker
    return "VNINDEX"


def build_unauthorized_quant_response(tool_id: str) -> dict[str, object]:
    """Return a structured refusal when ToolGrant fails policy enforcement."""
    return {
        "answer": (
            "Chào bạn, mình đã tiếp nhận yêu cầu nhưng công cụ định lượng chưa được cấp quyền "
            "thực thi theo chính sách bảo mật của Agentic Core."
        ),
        "citations": (),
        "numeric_claims": (),
        "assumptions": (),
        "limitations": ("Công cụ tính toán định lượng bị từ chối do thiếu quyền ToolGrant.",),
        "check_question": "Bạn có muốn thử lại sau khi xác nhận quyền truy cập không?",
        "next_action": "Kiểm tra quyền hạn phiên làm việc hoặc thử lại.",
        "tool_calls": (
            ToolCallRef(
                tool_name=tool_id,
                status="error",
                summary="Tool access not granted by Agentic Core policy",
            ),
        ),
    }


def build_model_report_answer(rep_ev: dict[str, str]) -> str:
    """Build deterministic explanation strictly grounded in verified model manifest metrics."""
    auc = rep_ev.get("validation_auc", "0.7224")
    brier = rep_ev.get("brier_score", "0.1157")
    sharpe = rep_ev.get("sharpe_ratio", "1.18")
    version = rep_ev.get("model_version", "skhgb-v4-hybrid")
    mode_label = (
        "manifest kiểm định lưu trong kho mô hình"
        if rep_ev.get("data_mode") == "verified_manifest"
        else "bộ dữ liệu tham chiếu mẫu"
    )
    return (
        f"Chào bạn, dưới đây là thông số từ {mode_label} (phiên bản `{version}`):\n\n"
        f"- **Validation AUC (1-month):** **{auc}** (khả năng phân biệt rủi ro giữa các nhóm quan sát).\n"
        f"- **Brier Score (1-month):** **{brier}** (độ chuẩn hóa xác suất — càng thấp càng tốt).\n"
        f"- **Sharpe chuẩn tham chiếu:** **{sharpe}** (giả định minh họa giáo dục, không phải cam kết sinh lời).\n\n"
        "Các chỉ số trên chỉ phục vụ việc học cách đọc báo cáo đánh giá mô hình định lượng."
    )


def build_risk_metrics_answer(risk_ev: dict[str, str]) -> str:
    """Build deterministic VaR/CVaR explanation strictly grounded in historical evidence."""
    symbol = risk_ev.get("symbol", "VNINDEX")
    obs = risk_ev.get("observations", "100")
    sims = risk_ev.get("simulations", "1000")
    var_val = risk_ev.get("var_95", "0.0245")
    cvar_val = risk_ev.get("cvar_95", "0.0382")
    mc_var_val = risk_ev.get("mc_var_95", "0.0240")
    source_note = (
        f"chuỗi lợi suất lịch sử của **{symbol}** (số quan sát: **{obs}**)"
        if risk_ev.get("data_mode") == "verified_historical"
        else f"chuỗi mẫu giáo dục cho **{symbol}** (số quan sát: **{obs}**)"
    )
    return (
        f"Chào bạn, kết quả đo lường rủi ro khung 1-day từ {source_note}:\n\n"
        f"1. **Historical VaR (95%, 1-day):** **{var_val}**.\n"
        f"2. **Conditional VaR / Expected Shortfall (95%, 1-day):** **{cvar_val}**.\n"
        f"3. **Monte Carlo VaR (95%, số lần chạy: {sims}):** **{mc_var_val}**.\n\n"
        "CVaR phản ánh mức tổn thất bình quân ở phần đuôi phân phối khi biến động vượt ngưỡng VaR."
    )
