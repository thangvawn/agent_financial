"""SQLite storage, lazy PDF indexing, and zero-cost search for library items."""

from __future__ import annotations

import json
from datetime import datetime, timezone
from pathlib import Path
from typing import Any
from urllib.parse import unquote, urlsplit

from fastapi import HTTPException

from risk_dashboard.app.config.settings import get_settings

from risk_dashboard.modules.learning.infrastructure.library_pdf_text import (
    MAX_INDEX_PAGES,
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
CREATE TABLE IF NOT EXISTS learning_library_pdf_index (
    item_id TEXT PRIMARY KEY REFERENCES learning_library_items(id) ON DELETE CASCADE,
    file_version TEXT NOT NULL,
    total_pages INTEGER NOT NULL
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
        src = unquote(urlsplit(str(item.get("source_url") or "")).path)
        if not src.startswith("/learning-assets/books/") or ".." in Path(src).parts:
            return None
        if not str(item.get("source_url") or "").startswith("/learning-assets/books/"):
            return None
        relative = src.removeprefix("/learning-assets/")
        settings = get_settings()
        for asset_root in (
            settings.learning_assets_dir, settings.frontend_dist / "learning-assets",
            settings.project_root / "frontend/public/learning-assets",
        ):
            candidate = (asset_root / relative).resolve()
            if candidate.is_relative_to(asset_root.resolve()) and candidate.suffix.lower() == ".pdf" and candidate.is_file():
                return candidate
        return None

    def ensure_pages_indexed(self, owner: str, item_id: str) -> tuple[dict[str, Any], int]:
        item = self._owned_item(owner, item_id)
        pdf_path = self._resolve_local_pdf(owner, item)
        if pdf_path is None:
            raise HTTPException(409, "Tài liệu này mới có thông tin thư mục. Hãy tải bản PDF lên kệ sách để tra cứu và tóm tắt theo trang.")
        stat = pdf_path.stat()
        version = f"{pdf_path}:{stat.st_size}:{stat.st_mtime_ns}"
        with open_app_state_db() as conn:
            row = conn.execute(
                "SELECT total_pages FROM learning_library_pdf_index WHERE item_id=? AND file_version=?",
                (item_id, version),
            ).fetchone()
        if row:
            return item, int(row["total_pages"])
        total_pages, extracted = extract_pdf_pages(pdf_path)
        with open_app_state_db() as conn:
            # Legacy page rows can be catalog metadata. Only trust an index built from this file.
            conn.execute("DELETE FROM learning_library_pages WHERE item_id=?", (item_id,))
            conn.executemany(
                "INSERT INTO learning_library_pages (item_id, page_num, content) VALUES (?, ?, ?)",
                [(item_id, page_num, content) for page_num, content in extracted],
            )
            conn.execute(
                "INSERT OR REPLACE INTO learning_library_pdf_index (item_id, file_version, total_pages) VALUES (?, ?, ?)",
                (item_id, version, total_pages),
            )
        return item, total_pages

    def search_pages(self, owner: str, item_id: str, query: str, limit: int = 12) -> dict[str, Any]:
        item, total_pages = self.ensure_pages_indexed(owner, item_id)
        needle = normalize_search_text(query)
        if not needle:
            return {"item_id": item_id, "query": query, "total_pages": total_pages, "indexed_pages": min(total_pages, MAX_INDEX_PAGES), "hits": []}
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
        return {"item_id": item_id, "title": item.get("title", ""), "query": query, "total_pages": total_pages, "indexed_pages": min(total_pages, MAX_INDEX_PAGES), "hits": hits}

    def get_window_text(self, owner: str, item_id: str, page: int = 1, span: int = 5) -> dict[str, Any]:
        item, total_pages = self.ensure_pages_indexed(owner, item_id)
        if page > total_pages:
            raise HTTPException(422, f"Tài liệu có {total_pages} trang. Hãy chọn một trang trong phạm vi này.")
        start_page = max(1, page - (span - 1) // 2)
        end_page = min(total_pages, page + span // 2)
        if end_page > MAX_INDEX_PAGES:
            # Large PDFs have a bounded search index. Read the selected pages directly.
            path = self._resolve_local_pdf(owner, item)
            if path is None:
                raise HTTPException(409, "Chưa tìm thấy tệp để trích xuất trang đã chọn.")
            _, rows = extract_pdf_pages(path, start_page, end_page)
        else:
            with open_app_state_db() as conn:
                rows = conn.execute(
                    "SELECT page_num, content FROM learning_library_pages "
                    "WHERE item_id=? AND page_num BETWEEN ? AND ? ORDER BY page_num",
                    (item_id, start_page, end_page),
                ).fetchall()
        # Give each page a share of the window so a long first page cannot crowd out the chosen page.
        page_budget = MAX_WINDOW_CHARS // max(1, len(rows))
        blocks = []
        evidence = []
        for number, content in rows:
            text = (content or "").strip()
            if len(text) > page_budget:
                text = text[:page_budget] + "…"
            if text:
                evidence.append(f"## Trang {number}\n{text}")
            blocks.append(f"## Trang {number}\n" + (text or "(Trang ảnh / không có lớp văn bản)"))
        header = f"# {item.get('title', 'Tài liệu')}\nTác giả: {item.get('author') or 'Chưa rõ'} | Trang {start_page}-{end_page}/{total_pages}"
        return {
            "item": item, "start_page": start_page, "end_page": end_page, "total_pages": total_pages,
            "markdown": "\n\n".join([header, *blocks]), "evidence": "\n\n".join(evidence),
        }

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
