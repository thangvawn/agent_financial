from __future__ import annotations

import asyncio
from pathlib import Path

from risk_dashboard.modules.agentic_core.domain.tools import ToolGrant
from risk_dashboard.modules.ai_tutor.application.reviewers import EvidenceAndNumericReviewer
from risk_dashboard.modules.ai_tutor.application.specialists.quant_specialist import QuantSpecialist
from risk_dashboard.modules.ai_tutor.infrastructure.adapters.learning_adapter import (
    LearningLessonContextTool,
    LearningQuizContextTool,
)
from risk_dashboard.modules.ai_tutor.infrastructure.adapters.quant_adapter import (
    QuantModelReportTool,
    QuantRiskMetricsTool,
    QuantVarSummaryTool,
)
from risk_dashboard.modules.learning.application.checkpoint_service import LearningCheckpointService
from risk_dashboard.modules.learning.infrastructure.catalog_reader import SqliteLearningCatalog
from risk_dashboard.modules.learning.infrastructure.repositories.sqlite import reset_learning_state
from risk_dashboard.platform.database import apply_migrations, clear_db_path_cache, open_app_state_db

GRANT = ToolGrant(
    grant_id="g1",
    run_id="r1",
    tool_id="test",
    scopes=("learning:read", "quant:read"),
    expires_at="2026-08-28T12:00:00+00:00",
)


def test_learning_lesson_context_tool() -> None:
    tool = LearningLessonContextTool()
    res = asyncio.run(tool.execute(GRANT))
    assert res["source"] == "learning_catalog"
    assert "lesson_title" in res
    assert "summary" in res
    assert "key_takeaway" in res


def test_learning_quiz_context_tool_excludes_answer_key() -> None:
    tool = LearningQuizContextTool()
    res = asyncio.run(tool.execute(GRANT))
    assert res["source"] == "quiz_bank"
    assert "question_prompt" in res
    assert "correct_answer" not in res
    assert "answer_key" not in res


def test_quant_risk_metrics_uses_verified_historical_and_honest_fallback(tmp_path: Path) -> None:
    tool = QuantRiskMetricsTool()
    res = asyncio.run(tool.execute(GRANT, symbol="FPT"))
    assert res["source"] == "quant_engine"
    assert res["symbol"] == "FPT"
    assert res["data_mode"] == "verified_historical"
    assert res["observations"] == "252"
    assert res["freshness"].startswith("historical_eod:")
    assert float(res["cvar_95"]) >= float(res["var_95"])
    assert res["confidence"] == "95%"
    assert res["unit"] == "pct"

    fallback_res = asyncio.run(QuantRiskMetricsTool(project_root=tmp_path).execute(GRANT, symbol="FPT"))
    assert fallback_res["data_mode"] == "educational_sample_fallback"
    assert fallback_res["freshness"] == "sample_static"
    assert fallback_res["as_of"] == "sample_benchmark"


def test_quant_var_and_model_report_read_manifest() -> None:
    var_res = asyncio.run(QuantVarSummaryTool().execute(GRANT))
    assert var_res["source"] == "var_engine"
    assert var_res["data_mode"] == "educational_reference"

    model_res = asyncio.run(QuantModelReportTool().execute(GRANT))
    assert model_res["source"] == "quant_research"
    assert model_res["data_mode"] == "verified_manifest"
    assert model_res["model_version"] == "skhgb-v4-hybrid"
    assert model_res["validation_auc"] == "0.7224"
    assert model_res["brier_score"] == "0.1157"
    assert model_res["freshness"].startswith("manifest:")
    assert "sharpe_ratio" in model_res


def test_quant_specialist_passes_numeric_reviewer_grounding() -> None:
    specialist = QuantSpecialist()
    reviewer = EvidenceAndNumericReviewer()
    for query, expected_text in (
        ("Tính VaR 95% của FPT", "FPT"),
        ("Xem báo cáo benchmark mô hình định lượng", "skhgb-v4-hybrid"),
    ):
        res = asyncio.run(specialist.handle(intent="quant", user_query=query, grant=GRANT))
        _, accepted_claims, sanitized, rejections = reviewer.review(
            candidate_text=res["answer"],
            evidence=res["evidence"],
            citations=res["citations"],
            numeric_claims=res["numeric_claims"],
        )
        assert not rejections
        assert len(accepted_claims) == 2
        assert expected_text in sanitized


def test_frontend_bctc_lesson_alias_resolves_vietnamese_checkpoint(tmp_path: Path, monkeypatch) -> None:
    monkeypatch.setenv("RISK_DASHBOARD_DB_PATH", str(tmp_path / "catalog.db"))
    clear_db_path_cache()
    reset_learning_state()
    with open_app_state_db() as conn:
        apply_migrations(conn)

    lesson = SqliteLearningCatalog().get_lesson(lesson_id="bctc-l1")
    assert lesson.lesson_id == "bctc-l1"
    assert "Báo cáo Tài chính" in lesson.title

    cp = LearningCheckpointService().create_checkpoint(account_id="acc_test_bctc", lesson_id="bctc-l1")
    assert cp.lesson_id == "bctc-l1"
    assert "Bảng Cân đối Kế toán" in cp.options
    clear_db_path_cache()
