"""Property-based tests for Tab 2 (News) specialist chat history budget & isolation."""
from __future__ import annotations

import random

import pytest

from risk_dashboard.modules.agentic_core.infrastructure.specialist_chats import (
    ChatSpace,
    StaleChat,
)
from risk_dashboard.platform.database import (
    clear_db_path_cache,
    clear_migration_cache,
)

SEED = 20261211


@pytest.fixture(autouse=True)
def _isolated_db(tmp_path, monkeypatch):
    db_path = str(tmp_path / "news_specialist_prop.db")
    monkeypatch.setenv("RISK_DASHBOARD_DB_PATH", db_path)
    monkeypatch.setenv("RISK_DASHBOARD_APP_STATE_DB", db_path)
    monkeypatch.setenv("RISK_DASHBOARD_SQLITE", db_path)
    clear_db_path_cache()
    clear_migration_cache()
    yield
    clear_db_path_cache()
    clear_migration_cache()


def test_property_news_chat_history_respects_turn_and_char_budget() -> None:
    rng = random.Random(SEED)
    space = ChatSpace(owner="acct_news_a", agent="news")
    chat = space.create("create-news-budget")
    chat_id = chat["id"]

    # Insert 18 turns with randomized payload lengths (up to ~3500 chars each).
    revision = chat["revision"]
    for idx in range(18):
        q_len = rng.randint(20, 400)
        a_len = rng.randint(150, 3200)
        question = f"Hỏi {idx}: " + ("x" * q_len)
        reply = {"answer": f"Đáp {idx}: " + ("y" * a_len), "source": "openai"}
        req_id = f"req-{idx}"
        fp = f"fp-{idx}"
        _, history = space.prepare(chat_id, req_id, revision, fp)
        total_chars = sum(len(m["content"]) for m in history)
        assert len(history) <= 24  # at most 12 user/assistant pairs
        assert total_chars <= 24000
        # User and assistant messages must strictly alternate in chronological order.
        for i in range(0, len(history), 2):
            assert history[i]["role"] == "user"
            assert history[i + 1]["role"] == "assistant"
        updated = space.append(chat_id, req_id, revision, fp, question, reply, f"art-{idx}")
        revision = updated["revision"]

    # Final prepare on turn 18 sees capped history <= 12 pairs and <= 24000 chars.
    _, final_history = space.prepare(chat_id, "req-final", revision, "fp-final")
    assert 2 <= len(final_history) <= 24
    assert sum(len(m["content"]) for m in final_history) <= 24000


def test_property_specialist_chat_cross_account_and_cross_agent_isolation() -> None:
    rng = random.Random(SEED + 1)
    agents = ("news", "bctc", "quant")
    accounts = ("acct_1", "acct_2", "acct_3")

    created: list[tuple[str, str, str]] = []
    for i in range(15):
        acct = rng.choice(accounts)
        agent = rng.choice(agents)
        space = ChatSpace(owner=acct, agent=agent)
        chat = space.create(f"key-{i}")
        created.append((acct, agent, chat["id"]))

    for acct, agent, chat_id in created:
        # Wrong account on same agent must raise LookupError for read/delete/prepare.
        other_acct = next(a for a in accounts if a != acct)
        foreign_acct_space = ChatSpace(owner=other_acct, agent=agent)
        with pytest.raises(LookupError):
            foreign_acct_space.read(chat_id)
        with pytest.raises(LookupError):
            foreign_acct_space.delete(chat_id)

        # Wrong agent on same account must raise LookupError.
        other_agent = next(ag for ag in agents if ag != agent)
        foreign_agent_space = ChatSpace(owner=acct, agent=other_agent)
        with pytest.raises(LookupError):
            foreign_agent_space.read(chat_id)
        with pytest.raises(LookupError):
            foreign_agent_space.delete(chat_id)

        # Idempotency conflict with same request_id + different fingerprint raises StaleChat.
        own = ChatSpace(owner=acct, agent=agent)
        own.append(chat_id, "r1", 0, "fp-1", "q1", {"answer": "a1"}, "")
        with pytest.raises(StaleChat):
            own.prepare(chat_id, "r1", 1, "fp-different")
