from __future__ import annotations

import sqlite3
from pathlib import Path

import pytest

from risk_dashboard.platform.database import (
    clear_db_path_cache,
    clear_migration_cache,
    connect_db,
    open_db,
)


def test_file_db_enables_wal_and_safe_pragmas(tmp_path: Path, monkeypatch):
    target = tmp_path / "wal_check.db"
    monkeypatch.setenv("RISK_DASHBOARD_DB_PATH", str(target))
    clear_db_path_cache()
    clear_migration_cache()

    with open_db() as conn:
        journal_mode = conn.execute("PRAGMA journal_mode").fetchone()[0]
        synchronous = conn.execute("PRAGMA synchronous").fetchone()[0]
        foreign_keys = conn.execute("PRAGMA foreign_keys").fetchone()[0]
        busy_timeout = conn.execute("PRAGMA busy_timeout").fetchone()[0]

        assert str(journal_mode).lower() == "wal"
        assert int(synchronous) == 1  # NORMAL
        assert int(foreign_keys) == 1
        assert int(busy_timeout) == 15000

        with pytest.raises(sqlite3.IntegrityError):
            conn.execute(
                """
                INSERT INTO telegram_market_delivery_chunks (
                  delivery_id, chunk_index, status, created_at, updated_at
                ) VALUES (999999, 0, 'pending', '2026-01-01T00:00:00Z', '2026-01-01T00:00:00Z')
                """
            )


def test_memory_db_runs_migrations_each_time_without_wal_error(tmp_path: Path, monkeypatch):
    monkeypatch.chdir(tmp_path)

    for _ in range(2):
        conn = connect_db(":memory:")
        try:
            foreign_keys = conn.execute("PRAGMA foreign_keys").fetchone()[0]
            busy_timeout = conn.execute("PRAGMA busy_timeout").fetchone()[0]
            assert int(foreign_keys) == 1
            assert int(busy_timeout) == 15000
            row = conn.execute(
                "SELECT 1 FROM sqlite_master WHERE type='table' AND name='app_kv'"
            ).fetchone()
            assert row is not None
        finally:
            conn.close()

    with open_db(":memory:") as conn:
        conn.execute("INSERT INTO app_kv(key, value) VALUES (?, ?)", ("mem", "ok"))
        assert conn.execute("SELECT value FROM app_kv WHERE key='mem'").fetchone()[0] == "ok"

    assert not (tmp_path / ":memory:").exists()
