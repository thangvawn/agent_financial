"""Tests for SSE streaming endpoint POST /{agent}/{cid}/turns/stream."""
from __future__ import annotations

import json
from types import SimpleNamespace
from uuid import uuid4

import httpx
import pytest
from fastapi import FastAPI, Header
from fastapi.testclient import TestClient

from risk_dashboard.modules.agentic_core.api import specialist_chats as api
from risk_dashboard.platform.database import clear_db_path_cache, clear_migration_cache


@pytest.fixture(autouse=True)
def _isolated_db(tmp_path, monkeypatch):
    db_path = str(tmp_path / "stream.db")
    monkeypatch.setenv("RISK_DASHBOARD_DB_PATH", db_path)
    monkeypatch.setenv("RISK_DASHBOARD_APP_STATE_DB", db_path)
    monkeypatch.setenv("RISK_DASHBOARD_SQLITE", db_path)
    clear_db_path_cache()
    clear_migration_cache()
    yield
    clear_db_path_cache()
    clear_migration_cache()


def test_specialist_sse_stream_emits_deltas_and_persists_turn(monkeypatch) -> None:
    app = FastAPI()
    app.include_router(api.router)

    def who(x_owner: str = Header("alice")):
        return SimpleNamespace(account_id=x_owner, is_anonymous=False)

    app.dependency_overrides[api.resolve_principal] = who
    monkeypatch.setenv("OPENAI_API_KEY", "sk-stream-test")

    class FakeStreamResp:
        status_code = 200

        async def __aenter__(self):
            return self

        async def __aexit__(self, *args):
            return False

        def raise_for_status(self):
            return None

        async def aiter_lines(self):
            for tok in ("Chào ", "bạn, ", "Sharpe ", "đo lợi suất/rủi ro."):
                yield "data: " + json.dumps({"choices": [{"delta": {"content": tok}}]})
            yield "data: [DONE]"

    monkeypatch.setattr(httpx.AsyncClient, "stream", lambda self, *a, **kw: FakeStreamResp())

    with TestClient(app) as client:
        chat = client.post("/chats/learn", json={"request_id": str(uuid4())}).json()
        cid = chat["id"]
        with client.stream(
            "POST",
            f"/chats/learn/{cid}/turns/stream",
            json={
                "request_id": str(uuid4()),
                "revision": 0,
                "prompt": "Sharpe là gì?",
                "context": {"subtab": "courses", "topic": "Sharpe"},
            },
        ) as resp:
            assert resp.status_code == 200
            raw = resp.read().decode("utf-8")

        assert "event: meta" in raw
        assert raw.count("event: delta") >= 4
        assert "event: done" in raw
        persisted = client.get(f"/chats/learn/{cid}").json()
        assert len(persisted["turns"]) == 1
        assert persisted["turns"][0]["reply"]["answer"] == "Chào bạn, Sharpe đo lợi suất/rủi ro."
        assert persisted["turns"][0]["reply"]["source"] == "openai"
