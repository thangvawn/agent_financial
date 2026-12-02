"""PDF page text extraction and accent-insensitive Vietnamese search helpers."""

from __future__ import annotations

import re
import unicodedata
from pathlib import Path

import pypdfium2 as pdfium

from risk_dashboard.modules.learning.infrastructure.personal_library import _pdf_lock
from risk_dashboard.platform.database.app_state import open_app_state_db

MAX_INDEX_PAGES = 450


def normalize_search_text(text: str) -> str:
    """Fold accents and lowercase for fast accent-insensitive Vietnamese search."""
    decomposed = unicodedata.normalize("NFKD", text or "").replace("đ", "d").replace("Đ", "d")
    stripped = "".join(ch for ch in decomposed if not unicodedata.combining(ch))
    return re.sub(r"\s+", " ", stripped).strip().lower()


def extract_pdf_pages(pdf_path: Path) -> list[tuple[int, str]]:
    """Extract cleaned per-page text sequentially under the shared pdfium lock."""
    pages: list[tuple[int, str]] = []
    with _pdf_lock, pdfium.PdfDocument(pdf_path) as document:
        total = min(len(document), MAX_INDEX_PAGES)
        for idx in range(total):
            page = document[idx]
            textpage = page.get_textpage()
            try:
                raw = textpage.get_text_range() or ""
            finally:
                textpage.close()
                page.close()
            cleaned = re.sub(r"[ \t]+", " ", raw).strip()
            pages.append((idx + 1, cleaned))
    return pages


def make_snippet(content: str, query: str, radius: int = 90) -> str:
    """Extract compact readable snippet around the first query match."""
    if not content:
        return ""
    fold_content = normalize_search_text(content)
    fold_query = normalize_search_text(query)
    idx = fold_content.find(fold_query) if fold_query else -1
    if idx < 0:
        return re.sub(r"\s+", " ", content[: radius * 2]).strip()
    start = max(0, idx - radius)
    end = min(len(content), idx + len(fold_query) + radius)
    prefix = "..." if start > 0 else ""
    suffix = "..." if end < len(content) else ""
    snippet_body = re.sub(r"\s+", " ", content[start:end]).strip()
    return f"{prefix}{snippet_body}{suffix}"


def slugify_filename(title: str) -> str:
    """Create a safe ASCII filename slug for Markdown downloads."""
    folded = re.sub(r"[^a-z0-9]+", "-", normalize_search_text(title)).strip("-")
    return (folded[:60] or "tai-lieu") + "-notebooklm.md"


def build_export_markdown(item: dict, rows: list) -> str:
    """Format all indexed pages into a clean Markdown document for NotebookLM upload."""
    title = str(item.get("title") or "Tài liệu")
    author = str(item.get("author") or "Chưa rõ")
    parts = [f"# {title}", f"Tác giả: {author}", f"Tổng số trang đã tách: {len(rows)}", ""]
    for row in rows:
        text = (row["content"] or "").strip() or "(Trang ảnh / không có lớp văn bản)"
        parts.append(f"## Trang {row['page_num']}\n\n{text}")
    return "\n\n".join(parts)


def export_full_markdown(store, owner: str, item_id: str) -> tuple[str, str]:
    """Return downloadable (filename, full_markdown) for a library item."""
    item, _ = store.ensure_pages_indexed(owner, item_id)
    with open_app_state_db() as conn:
        rows = conn.execute(
            "SELECT page_num, content FROM learning_library_pages WHERE item_id=? ORDER BY page_num",
            (item_id,),
        ).fetchall()
    return slugify_filename(str(item.get("title") or "")), build_export_markdown(item, rows)

