from fastapi.testclient import TestClient

from risk_dashboard.api.main import app
from risk_dashboard.modules.admin_cms.infrastructure.repositories.sqlite import reset_admin_cms_state
from risk_dashboard.modules.home_onboarding.infrastructure.repositories.sqlite import (
    reset_home_onboarding_state,
)
from risk_dashboard.modules.learning.infrastructure.repositories.sqlite import reset_learning_state


def _content_ops_headers(role: str) -> dict[str, str]:
    return {
        "X-Admin-Content-Ops-Key": "content-ops-test",
        "X-Content-Ops-Role": role,
    }


def _trust_headers() -> dict[str, str]:
    return {"X-Admin-Trust-Safety-Key": "trust-test"}


def _complete_basic_onboarding(client: TestClient) -> str:
    session_id = client.post("/api/v1/public/onboarding/start").json()["session_id"]
    complete = client.post(
        "/api/v1/public/onboarding/complete",
        json={
            "session_id": session_id,
            "answers": [
                {"question_key": "primary_goal", "answer_value": "understand_finance_basics"},
                {"question_key": "knowledge_level", "answer_value": "beginner"},
                {"question_key": "primary_interest", "answer_value": "basics"},
                {"question_key": "current_state", "answer_value": "no_clear_financial_system"},
                {"question_key": "risk_tolerance_prelim", "answer_value": "very_cautious"},
            ],
        },
    )
    assert complete.status_code == 200
    return session_id


def test_ai_assistant_route_removed(monkeypatch):
    reset_home_onboarding_state()
    reset_learning_state()
    reset_admin_cms_state()
    monkeypatch.setenv("ADMIN_TRUST_SAFETY_KEY", "trust-test")
    client = TestClient(app)

    session_id = _complete_basic_onboarding(client)
    blocked = client.post(
        "/api/v1/public/ai-assistant/respond",
        json={
            "session_id": session_id,
            "surface": "learning",
            "prompt": "So tai khoan 123456 va OTP 999999 cua toi co an toan khong?",
        },
    )
    assert blocked.status_code == 404
