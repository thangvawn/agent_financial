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


def test_legacy_subscription_expires_at_calendar_month_boundary(tmp_path, monkeypatch):
    import json
    from datetime import datetime, timezone
    from risk_dashboard.modules.auth.application import subscription_service as billing
    from risk_dashboard.platform.database import open_app_state_db

    account, _ = _register_user(tmp_path, monkeypatch, "old")
    record = {"tier": "pro", "plan_id": "pro_monthly", "activated_at": "2024-01-31T12:00:00+00:00"}
    with open_app_state_db() as conn:
        conn.execute("INSERT INTO app_kv (key, value) VALUES (?, ?)",
                     (f"billing:sub:{account.account_id}", json.dumps(record)))
    monkeypatch.setattr(billing, "utc_now", lambda: datetime(2024, 2, 29, 11, 59, tzinfo=timezone.utc))
    assert billing.get_subscription(account.account_id)["expires_at"] == "2024-02-29T12:00:00+00:00"
    assert billing.get_account_tier(account.account_id) == "pro"
    monkeypatch.setattr(billing, "utc_now", lambda: datetime(2024, 2, 29, 12, tzinfo=timezone.utc))
    assert billing.get_account_tier(account.account_id) == "community"


def test_renewal_adds_one_term_and_confirming_a_paid_order_is_idempotent(tmp_path, monkeypatch):
    from datetime import datetime, timezone
    from risk_dashboard.modules.auth.application import subscription_service as billing

    account, _ = _register_user(tmp_path, monkeypatch, "renew")
    now = datetime(2024, 1, 31, 12, tzinfo=timezone.utc)
    monkeypatch.setattr(billing, "utc_now", lambda: now)
    monkeypatch.setattr(billing, "utc_now_iso", lambda: now.isoformat())

    monthly = billing.create_vietqr_checkout(account.account_id, "pro_monthly")
    billing.confirm_vietqr_payment(account.account_id, monthly["order_code"])
    semester = billing.create_vietqr_checkout(account.account_id, "pro_semester")
    renewal = billing.confirm_vietqr_payment(account.account_id, semester["order_code"])
    assert renewal["subscription"]["expires_at"] == "2024-06-29T12:00:00+00:00"

    for order in (monthly, semester):
        retry = billing.confirm_vietqr_payment(account.account_id, order["order_code"])
        assert retry["subscription"] == billing.get_subscription(account.account_id)
        assert retry["subscription"]["order_code"] == semester["order_code"]
        assert retry["subscription"]["expires_at"] == renewal["subscription"]["expires_at"]
    now = datetime(2024, 6, 29, 12, tzinfo=timezone.utc)
    assert billing.confirm_vietqr_payment(account.account_id, semester["order_code"])["subscription"]["tier"] == "free"
