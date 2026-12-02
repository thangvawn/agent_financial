"""SQLite storage, lazy PDF indexing, and zero-cost search for library items."""

from __future__ import annotations

import json
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from risk_dashboard.modules.learning.infrastructure.library_pdf_text import (
    extract_pdf_pages,
    make_snippet,
    normalize_search_text,
)
from risk_dashboard.modules.learning.infrastructure.personal_library import PersonalLibrary
from risk_dashboard.platform.database.app_state import open_app_state_db

MAX_WINDOW_CHARS = 12000

_NOTEBOOK_SCHEMA = """
CREATE TABLE IF NOT EXISTS learning_library_pages (
    item_id TEXT NOT NULL,
    page_num INTEGER NOT NULL,
    content TEXT NOT NULL,
    PRIMARY KEY (item_id, page_num)
);
CREATE TABLE IF NOT EXISTS learning_library_notebooklm (
    item_id TEXT PRIMARY KEY,
    account_id TEXT NOT NULL,
    notebooklm_url TEXT NOT NULL,
    updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS learning_library_ai_cache (
    cache_key TEXT PRIMARY KEY,
    account_id TEXT NOT NULL,
    item_id TEXT NOT NULL,
    page_num INTEGER NOT NULL,
    mode TEXT NOT NULL,
    answer TEXT NOT NULL,
    bullets_json TEXT NOT NULL,
    key_terms_json TEXT NOT NULL,
    provider TEXT NOT NULL,
    created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_library_ai_item ON learning_library_ai_cache(account_id, item_id);
"""


def _utc_now() -> str:
    return datetime.now(timezone.utc).isoformat()


class LibraryNotebookStore:
    """Repository managing per-book NotebookLM links, PDF page cache, and AI cache."""

    def __init__(self) -> None:
        self._library = PersonalLibrary()
        with open_app_state_db() as conn:
            conn.executescript(_NOTEBOOK_SCHEMA)

    def _owned_item(self, owner: str, item_id: str) -> dict[str, Any]:
        return self._library.get(owner, item_id)

    def get_notebooklm(self, owner: str, item_id: str) -> dict[str, str]:
        self._owned_item(owner, item_id)
        with open_app_state_db() as conn:
            row = conn.execute(
                "SELECT notebooklm_url, updated_at FROM learning_library_notebooklm "
                "WHERE item_id=? AND account_id=?",
                (item_id, owner),
            ).fetchone()
        return {
            "item_id": item_id,
            "notebooklm_url": row["notebooklm_url"] if row else "",
            "updated_at": row["updated_at"] if row else "",
        }

    def set_notebooklm(self, owner: str, item_id: str, url: str) -> dict[str, str]:
        self._owned_item(owner, item_id)
        timestamp = _utc_now()
        with open_app_state_db() as conn:
            if url:
                conn.execute(
                    """INSERT INTO learning_library_notebooklm
                    (item_id, account_id, notebooklm_url, updated_at) VALUES (?, ?, ?, ?)
                    ON CONFLICT(item_id) DO UPDATE SET
                        account_id=excluded.account_id,
                        notebooklm_url=excluded.notebooklm_url,
                        updated_at=excluded.updated_at""",
                    (item_id, owner, url, timestamp),
                )
            else:
                conn.execute(
                    "DELETE FROM learning_library_notebooklm WHERE item_id=? AND account_id=?",
                    (item_id, owner),
                )
        return {"item_id": item_id, "notebooklm_url": url, "updated_at": timestamp if url else ""}

    def list_notebooklm_map(self, owner: str) -> dict[str, str]:
        with open_app_state_db() as conn:
            rows = conn.execute(
                "SELECT item_id, notebooklm_url FROM learning_library_notebooklm WHERE account_id=?",
                (owner,),
            ).fetchall()
        return {row["item_id"]: row["notebooklm_url"] for row in rows if row["notebooklm_url"]}

    def _resolve_local_pdf(self, owner: str, item: dict[str, Any]) -> Path | None:
        if item.get("origin") == "upload":
            return self._library.file_path(owner, item["id"])
        src = str(item.get("source_url") or "")
        if src.startswith("/learning-assets/books/") and ".." not in src:
            candidate = Path("frontend/public") / src.lstrip("/")
            if candidate.is_file() and candidate.suffix.lower() == ".pdf":
                return candidate
        return None

    def ensure_pages_indexed(self, owner: str, item_id: str) -> tuple[dict[str, Any], int]:
        item = self._owned_item(owner, item_id)
        with open_app_state_db() as conn:
            row = conn.execute(
                "SELECT COUNT(*) AS cnt FROM learning_library_pages WHERE item_id=?",
                (item_id,),
            ).fetchone()
            if row and int(row["cnt"]) > 0:
                return item, int(row["cnt"])
        pdf_path = self._resolve_local_pdf(owner, item)
        if pdf_path is not None:
            extracted = extract_pdf_pages(pdf_path)
        else:
            meta = f"{item.get('title', '')}\nTác giả: {item.get('author', '')}\nNguồn: {item.get('source_url', '')}"
            extracted = [(1, meta.strip())]
        with open_app_state_db() as conn:
            conn.executemany(
                "INSERT OR REPLACE INTO learning_library_pages (item_id, page_num, content) VALUES (?, ?, ?)",
                [(item_id, page_num, content) for page_num, content in extracted],
            )
        return item, len(extracted)

    def search_pages(self, owner: str, item_id: str, query: str, limit: int = 12) -> dict[str, Any]:
        item, total_pages = self.ensure_pages_indexed(owner, item_id)
        needle = normalize_search_text(query)
        if not needle:
            return {"item_id": item_id, "query": query, "total_pages": total_pages, "hits": []}
        with open_app_state_db() as conn:
            rows = conn.execute(
                "SELECT page_num, content FROM learning_library_pages WHERE item_id=? ORDER BY page_num",
                (item_id,),
            ).fetchall()
        hits: list[dict[str, Any]] = []
        for row in rows:
            content = row["content"] or ""
            if needle in normalize_search_text(content):
                hits.append({"page": int(row["page_num"]), "snippet": make_snippet(content, query)})
                if len(hits) >= limit:
                    break
        return {"item_id": item_id, "title": item.get("title", ""), "query": query, "total_pages": total_pages, "hits": hits}

    def get_window_text(self, owner: str, item_id: str, page: int = 1, span: int = 5) -> dict[str, Any]:
        item, total_pages = self.ensure_pages_indexed(owner, item_id)
        safe_total = max(total_pages, 1)
        center = max(1, min(page, safe_total))
        radius = max(0, (span - 1) // 2)
        start_page, end_page = max(1, center - radius), min(safe_total, center + radius)
        with open_app_state_db() as conn:
            rows = conn.execute(
                "SELECT page_num, content FROM learning_library_pages "
                "WHERE item_id=? AND page_num BETWEEN ? AND ? ORDER BY page_num",
                (item_id, start_page, end_page),
            ).fetchall()
        chunks, used_chars = [], 0
        for row in rows:
            text = (row["content"] or "").strip()
            block = f"## Trang {row['page_num']}\n{text or '(Trang ảnh / không có lớp văn bản)'}"
            if used_chars + len(block) > MAX_WINDOW_CHARS:
                rem = MAX_WINDOW_CHARS - used_chars
                if rem > 120:
                    chunks.append(block[:rem] + "...")
                break
            chunks.append(block)
            used_chars += len(block) + 2
        header = f"# {item.get('title', 'Tài liệu')}\nTác giả: {item.get('author') or 'Chưa rõ'} | Trang {start_page}-{end_page}/{safe_total}\n"
        return {"item": item, "start_page": start_page, "end_page": end_page, "total_pages": safe_total, "markdown": f"{header}\n" + "\n\n".join(chunks)}

    def get_cached_ai(self, cache_key: str) -> dict[str, Any] | None:
        with open_app_state_db() as conn:
            row = conn.execute("SELECT * FROM learning_library_ai_cache WHERE cache_key=?", (cache_key,)).fetchone()
        if not row:
            return None
        return {"answer": row["answer"], "bullets": json.loads(row["bullets_json"]), "key_terms": json.loads(row["key_terms_json"]), "provider": row["provider"]}

    def save_cached_ai(self, cache_key: str, owner: str, item_id: str, page_num: int, mode: str, payload: dict[str, Any]) -> None:
        with open_app_state_db() as conn:
            conn.execute(
                """INSERT OR REPLACE INTO learning_library_ai_cache
                (cache_key, account_id, item_id, page_num, mode, answer, bullets_json, key_terms_json, provider, created_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
                (cache_key, owner, item_id, page_num, mode, payload["answer"], json.dumps(payload["bullets"], ensure_ascii=False), json.dumps(payload["key_terms"], ensure_ascii=False), payload["provider"], _utc_now()),
            )
