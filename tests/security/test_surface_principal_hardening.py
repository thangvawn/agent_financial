from __future__ import annotations

from pathlib import Path

import pytest
from fastapi import HTTPException
from fastapi.testclient import TestClient

from risk_dashboard.api.main import app
from risk_dashboard.modules.auth.application.dependencies import resolve_surface_principal
from risk_dashboard.modules.auth.application.security import Account, hash_password, utc_now_iso
from risk_dashboard.modules.auth.application.services import RegisterAccount
from risk_dashboard.modules.auth.infrastructure.sqlite import (
    SqliteAccountRepository,
    SqliteAccountSessionRepository,
)
from risk_dashboard.platform.database import clear_db_path_cache


@pytest.fixture
def isolated_auth_db(tmp_path: Path, monkeypatch: pytest.MonkeyPatch):
    db_path = str(tmp_path / "surface_auth.db")
    monkeypatch.setenv("RISK_DASHBOARD_DB_PATH", db_path)
    monkeypatch.setenv("RISK_DASHBOARD_APP_STATE_DB", db_path)
    clear_db_path_cache()

    accounts = SqliteAccountRepository()
    sessions = SqliteAccountSessionRepository()
    account, session = RegisterAccount(accounts=accounts, sessions=sessions).execute(
        name="Victim User",
        email="victim@example.test",
        password="victim-strong-password-123",
    )
    yield {"accounts": accounts, "sessions": sessions, "account": account, "session": session}
    clear_db_path_cache()


def test_surface_principal_blocks_registered_account_id_spoofing(isolated_auth_db) -> None:
    account = isolated_auth_db["account"]

    # Direct spoofing via ?session_id=<registered account_id> must return 401
    with pytest.raises(HTTPException) as exc:
        resolve_surface_principal(authorization=None, session_id=account.account_id)
    assert exc.value.status_code == 401

    # End-to-end check on a surface endpoint protected by resolve_surface_principal
    client = TestClient(app)
    resp = client.get(f"/api/v1/public/learning/home?session_id={account.account_id}")
    assert resp.status_code == 401


def test_surface_principal_blocks_acc_prefix_and_custom_db_account_ids(isolated_auth_db) -> None:
    accounts: SqliteAccountRepository = isolated_auth_db["accounts"]
    pwd_hash, pwd_salt = hash_password("custom-pass-123")
    now = utc_now_iso()
    custom_account = Account(
        account_id="custom_legacy_user_42",
        email="custom42@example.test",
        name="Custom User",
        password_hash=pwd_hash,
        password_salt=pwd_salt,
        created_at=now,
        updated_at=now,
    )
    accounts.save(custom_account)

    for spoof_id in (
        "acc_0000000000000000",
        "ACC_0000000000000000",
        f" {isolated_auth_db['account'].account_id} ",
        custom_account.account_id,
        "sess_nonexistent_token",
    ):
        with pytest.raises(HTTPException) as exc:
            resolve_surface_principal(authorization=None, session_id=spoof_id)
        assert exc.value.status_code == 401


def test_surface_principal_preserves_anonymous_onboarding_and_bearer_flows(
    isolated_auth_db,
) -> None:
    account = isolated_auth_db["account"]
    session = isolated_auth_db["session"]
    client = TestClient(app)

    # 1. Legitimate anonymous onboarding UUID session_id still works
    start_resp = client.post("/api/v1/public/onboarding/start")
    assert start_resp.status_code == 200
    onboarding_sid = start_resp.json()["session_id"]

    anon_principal = resolve_surface_principal(authorization=None, session_id=onboarding_sid)
    assert anon_principal.is_anonymous is True
    assert anon_principal.account_id == onboarding_sid
    assert anon_principal.session_id == onboarding_sid

    learn_resp = client.get(f"/api/v1/public/learning/home?session_id={onboarding_sid}")
    assert learn_resp.status_code == 200

    # 2. Anonymous helper session IDs remain permitted
    named_anon = resolve_surface_principal(authorization=None, session_id="anon_video_api_session")
    assert named_anon.is_anonymous is True
    assert named_anon.account_id == "anon_video_api_session"

    # 3. Missing credentials fall back to ephemeral anonymous principal
    ephemeral = resolve_surface_principal(authorization=None, session_id=None)
    assert ephemeral.is_anonymous is True
    assert ephemeral.account_id.startswith("anon_")

    # 4. Authenticated Bearer session resolves to real registered account
    authed = resolve_surface_principal(
        authorization=f"Bearer {session.session_id}",
        session_id=None,
    )
    assert authed.is_anonymous is False
    assert authed.account_id == account.account_id
