"""On-demand paper discovery service (OpenAlex primary, arXiv q-fin fallback)."""
from __future__ import annotations

import json
import os
import sqlite3
import time
from collections.abc import Callable
from typing import Any

from risk_dashboard.modules.learning.crawlers.common import ResourceRow, upsert_resource
from risk_dashboard.platform.database import open_app_state_db

from .paper_discovery_sources import (
    default_http_fetch,
    fetch_arxiv,
    fetch_openalex,
)
from .paper_discovery_sources import (
    normalize_paper_query as _normalize_query,
)

_CACHE: dict[str, tuple[float, list[dict[str, Any]]]] = {}
_CACHE_TTL_SEC = 900.0


def _serialize_row(row: ResourceRow) -> dict[str, Any]:
    return {
        "paper_id": row.resource_id,
        "source": row.source,
        "title": row.title,
        "authors": json.loads(str(row.fields.get("authors_json") or "[]")),
        "abstract": str(row.fields.get("abstract") or ""),
        "url": row.url,
        "pdf_url": row.fields.get("pdf_url"),
        "category": row.fields.get("category") or row.source,
        "language": row.language,
        "topics": row.normalized_topics(),
        "published_at": row.fields.get("published_at"),
        "citation_count": row.fields.get("citation_count"),
    }


def _persist_rows(
    rows: list[ResourceRow], conn: sqlite3.Connection | None
) -> tuple[int, int, list[dict[str, Any]]]:
    def _write(db: sqlite3.Connection) -> tuple[int, int, list[dict[str, Any]]]:
        ins = upd = 0
        for row in rows:
            st = upsert_resource(db, row)
            ins += st == "inserted"
            upd += st == "updated"
        db.commit()
        return ins, upd, [_serialize_row(r) for r in rows]

    if conn is not None:
        return _write(conn)
    with open_app_state_db() as db:
        return _write(db)


def discover_and_store_papers(
    query: str,
    *,
    limit: int = 5,
    timeout: int = 5,
    fetcher: Callable[[str, int], str] | None = None,
    conn: sqlite3.Connection | None = None,
) -> dict[str, Any]:
    cleaned = query.strip()
    if len(cleaned) < 3:
        return {"query": query, "inserted": 0, "updated": 0, "items": []}
    if fetcher is None and (
        os.environ.get("PYTEST_CURRENT_TEST")
        or os.environ.get("NORTHSTAR_PAPER_AUTODISCOVER") == "0"
    ):
        return {"query": query, "inserted": 0, "updated": 0, "items": []}
    en_query, topics = _normalize_query(cleaned)
    cap = max(1, min(limit, 10))
    cache_key = f"{en_query}:{cap}"
    now = time.monotonic()
    if fetcher is None and cache_key in _CACHE and now - _CACHE[cache_key][0] < _CACHE_TTL_SEC:
        return {
            "query": query, "en_query": en_query, "inserted": 0, "updated": 0,
            "items": _CACHE[cache_key][1],
        }
    fetch = fetcher or default_http_fetch
    rows: list[ResourceRow] = []
    try:
        rows = fetch_openalex(en_query, topics, cap, timeout, fetch)
    except Exception:
        rows = []
    if not rows:
        try:
            rows = fetch_arxiv(en_query, topics, cap, timeout, fetch)
        except Exception:
            rows = []
    if not rows:
        return {"query": query, "en_query": en_query, "inserted": 0, "updated": 0, "items": []}
    inserted, updated, items = _persist_rows(rows, conn)
    if fetcher is None:
        _CACHE[cache_key] = (now, items)
    return {
        "query": query, "en_query": en_query,
        "inserted": inserted, "updated": updated, "items": items,
    }


def merge_discovered_papers(
    prompt: str, matched: list[dict[str, Any]], out: dict[str, Any]
) -> list[dict[str, Any]]:
    res = discover_and_store_papers(prompt, limit=4, timeout=4)
    fresh = res.get("items") or []
    if fresh:
        seen: set[str] = set()
        merged: list[dict[str, Any]] = []
        for item in [*fresh, *matched]:
            pid = str(item.get("paper_id") or "")
            if pid and pid not in seen:
                seen.add(pid)
                merged.append({
                    "paper_id": pid, "title": item.get("title"),
                    "abstract": str(item.get("abstract") or "")[:180], "url": item.get("url"),
                })
        matched = merged[:5]
    if res.get("inserted", 0) > 0:
        out["total_papers"] = int(out.get("total_papers", 0)) + int(res["inserted"])
        out["newly_added_papers"] = [str(it.get("title") or "") for it in fresh[:4]]
    return matched
