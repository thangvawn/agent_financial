"""Shared SQLite connection helper for Northstar.

Single-writer pattern: short-lived connections per call. Prefer one
transaction for multi-step writes (see market_portfolio.apply_fill_atomic).
"""

from __future__ import annotations

import os
import sqlite3
import threading
from collections.abc import Iterator
from contextlib import contextmanager
from pathlib import Path

from risk_dashboard.platform.database.config import get_db_path
from risk_dashboard.platform.database.migrate import apply_migrations

# Paths that already ran apply_migrations in this process.
_MIGRATION_LOCK = threading.RLock()
_migrated_paths: set[str] = set()
_journal_configured_paths: set[str] = set()


def clear_migration_cache() -> None:
    with _MIGRATION_LOCK:
        _migrated_paths.clear()
        _journal_configured_paths.clear()


def _is_memory_target(raw: str) -> bool:
    return raw == ":memory:" or (raw.startswith("file:") and ":memory:" in raw)


def _configure_pragmas(
    conn: sqlite3.Connection,
    *,
    file_backed: bool,
    path_key: str | None = None,
) -> None:
    """Apply safe per-connection concurrency, memory, and integrity PRAGMAs."""
    conn.execute("PRAGMA busy_timeout=15000")
    conn.execute("PRAGMA foreign_keys=ON")
    conn.execute("PRAGMA temp_store=MEMORY")
    if not file_backed:
        return
    cache_kb = int(os.environ.get("SQLITE_CACHE_SIZE_KB", "16384") or "16384")
    if cache_kb > 0:
        conn.execute(f"PRAGMA cache_size=-{cache_kb}")
    conn.execute("PRAGMA synchronous=NORMAL")
    if path_key is None or path_key not in _journal_configured_paths:
        desired = os.environ.get("SQLITE_JOURNAL_MODE", "WAL").strip().upper() or "WAL"
        row = conn.execute("PRAGMA journal_mode").fetchone()
        if not row or str(row[0]).upper() != desired:
            conn.execute(f"PRAGMA journal_mode={desired}")
        if path_key is not None:
            _journal_configured_paths.add(path_key)


def connect_db(db_path: str | Path | None = None) -> sqlite3.Connection:
    raw = str(db_path) if db_path is not None else str(get_db_path())
    if _is_memory_target(raw):
        conn = sqlite3.connect(
            raw,
            check_same_thread=False,
            timeout=15,
            uri=raw.startswith("file:"),
        )
        conn.row_factory = sqlite3.Row
        _configure_pragmas(conn, file_backed=False)
        apply_migrations(conn)
        return conn

    path = Path(raw)
    path.parent.mkdir(parents=True, exist_ok=True)
    existed = path.exists()
    # timeout: wait on locks under concurrent FastAPI workers (single-writer SQLite).
    # check_same_thread=False: connection must not be shared across threads.
    conn = sqlite3.connect(str(path), check_same_thread=False, timeout=15)
    try:
        conn.row_factory = sqlite3.Row
        key = str(path.resolve())
        _configure_pragmas(conn, file_backed=True, path_key=key)
        with _MIGRATION_LOCK:
            if not existed or key not in _migrated_paths:
                apply_migrations(conn)
                _migrated_paths.add(key)
        return conn
    except Exception:
        conn.close()
        raise


@contextmanager
def open_db(db_path: str | Path | None = None) -> Iterator[sqlite3.Connection]:
    """Open DB, apply migrations, commit on success, always close."""
    conn = connect_db(db_path)
    try:
        yield conn
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()
