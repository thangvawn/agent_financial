from __future__ import annotations

from fastapi.testclient import TestClient

from risk_dashboard.api.main import app
from risk_dashboard.modules.auth.application.dependencies import resolve_principal
from risk_dashboard.modules.auth.application.services import RegisterAccount
from risk_dashboard.modules.auth.infrastructure.sqlite import (
    SqliteAccountRepository,
    SqliteAccountSessionRepository,
)
from risk_dashboard.platform.database import clear_db_path_cache


def _register_user(tmp_path, monkeypatch, suffix: str):
    db_path = str(tmp_path / "billing_qa.db")
    monkeypatch.setenv("RISK_DASHBOARD_DB_PATH", db_path)
    monkeypatch.setenv("RISK_DASHBOARD_APP_STATE_DB", db_path)
    monkeypatch.setenv("RISK_DASHBOARD_SQLITE", db_path)
    clear_db_path_cache()
    return RegisterAccount(
        accounts=SqliteAccountRepository(),
        sessions=SqliteAccountSessionRepository(),
    ).execute(
        name=f"User {suffix}",
        email=f"billing-{suffix}-{tmp_path.name}@example.com",
        password="secure-password-123",
    )


def test_subscription_defaults_free_and_vietqr_upgrades_to_pro(tmp_path, monkeypatch) -> None:
    account_a, session_a = _register_user(tmp_path, monkeypatch, "a")
    _, session_b = _register_user(tmp_path, monkeypatch, "b")
    client = TestClient(app)

    headers_a = {"Authorization": f"Bearer {session_a.session_id}"}
    headers_b = {"Authorization": f"Bearer {session_b.session_id}"}

    initial = client.get("/api/v1/public/me/subscription", headers=headers_a)
    assert initial.status_code == 200
    assert initial.json()["tier"] == "free"
    assert initial.json()["daily_ai_quota"] == 5
    assert initial.json()["bctc_cases_limit"] == 2

    checkout = client.post(
        "/api/v1/public/me/vietqr-checkout",
        json={"plan_id": "pro_monthly"},
        headers=headers_a,
    )
    assert checkout.status_code == 200
    order = checkout.json()
    assert order["amount_vnd"] == 149000
    assert order["qr_svg_data_url"].startswith("data:image/svg+xml;utf8,")

    # Cross-account confirmation must be rejected (403).
    idor = client.post(
        "/api/v1/public/me/vietqr-confirm",
        json={"order_code": order["order_code"]},
        headers=headers_b,
    )
    assert idor.status_code == 403

    confirmed = client.post(
        "/api/v1/public/me/vietqr-confirm",
        json={"order_code": order["order_code"]},
        headers=headers_a,
    )
    assert confirmed.status_code == 200
    assert confirmed.json()["subscription"]["tier"] == "pro"
    assert confirmed.json()["subscription"]["daily_ai_quota"] == 150

    # Existing session receives Pro scopes immediately without re-login.
    principal = resolve_principal(authorization=f"Bearer {session_a.session_id}")
    assert principal.account_id == account_a.account_id
    assert "pro:pro_lab:use" in principal.scopes

    semester = client.post(
        "/api/v1/public/me/vietqr-checkout",
        json={"plan_id": "pro_semester"},
        headers=headers_b,
    )
    assert semester.status_code == 200
    assert semester.json()["amount_vnd"] == 399000

    missing = client.post(
        "/api/v1/public/me/vietqr-confirm",
        json={"order_code": "NSPRO_MISSING"},
        headers=headers_a,
    )
    assert missing.status_code == 404
    clear_db_path_cache()
