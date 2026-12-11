"""Persist the bundled finance reading list and page over the full public catalog."""

from __future__ import annotations

import hashlib
import json
from functools import lru_cache
from importlib.resources import files

from risk_dashboard.modules.learning.crawlers.common import ResourceRow, stable_id
from risk_dashboard.modules.learning.crawlers.paper_store import (
    serialize_paper,
    translation_source,
    upsert_paper,
)


@lru_cache(maxsize=1)
def _reading_list():
    data = (
        files("risk_dashboard.modules.learning.crawlers.sources")
        .joinpath("finance_papers.json")
        .read_bytes()
    )
    return hashlib.sha256(data).hexdigest(), json.loads(data)


def ensure_curated_papers(conn):
    revision, entries = _reading_list()
    key = "learning.finance-papers.revision"

    def current():
        saved = conn.execute("SELECT value FROM app_kv WHERE key=?", (key,)).fetchone()
        return saved and saved[0] == revision

    if current():
        return
    # Recheck after obtaining the writer lock; another API process can seed concurrently.
    with conn:
        conn.execute("BEGIN IMMEDIATE")
        if current():
            return
        for rank, entry in enumerate(entries):
            source, ext = entry["source"], entry["external_id"]
            raw = translation_source(source, ext, entry["url"], entry["pdf_url"])
            if not raw or raw != ext:
                raise ValueError(f"Unsupported curated paper identifier: {ext}")
            row = ResourceRow(
                kind="paper",
                resource_id=stable_id("paper", source, ext),
                source=source,
                external_id=ext,
                title=entry["title"],
                url=entry["url"],
                topics=entry["topics"],
                fields=dict(
                    authors_json=json.dumps(entry["authors"], ensure_ascii=False),
                    abstract=entry["abstract"],
                    pdf_url=entry["pdf_url"],
                    published_at=entry["published_at"],
                    category=source,
                ),
            )
            upsert_paper(conn, row, curated_order=rank, license=entry["license"])
        conn.execute(
            "INSERT INTO app_kv(key,value) VALUES (?,?) "
            "ON CONFLICT(key) DO UPDATE SET value=excluded.value",
            (key, revision),
        )


def list_catalog_papers(conn, *, topic, tier, language, limit, offset):
    ensure_curated_papers(conn)
    where = ["p.is_active = 1"]
    params = []
    if topic:
        where.append("""EXISTS (SELECT 1 FROM learning_resource_topics rt
            WHERE rt.resource_kind='paper' AND rt.resource_id=p.paper_id AND rt.topic_id=?)""")
        params.append(topic)
    for col, value in (("tier", tier), ("language", language)):
        if value:
            where.append(f"p.{col}=?")
            params.append(value)
    # A pre-existing DB can already contain publisher and OpenAlex rows for the same work.
    # Keep their ids intact, sharing one representative for each matching published work.
    filtered = f"""
        FROM learning_papers p LEFT JOIN learning_paper_sources s USING (paper_id)
        WHERE {" AND ".join(where)}
    """
    # Count and slice the same snapshot. Rank ids first so large abstracts are only
    # loaded for the requested page.
    with conn:
        conn.execute("BEGIN")
        total = conn.execute(
            "SELECT COUNT(DISTINCT COALESCE(s.identity_key, p.paper_id)) " + filtered,
            params,
        ).fetchone()[0]
        rows = conn.execute(
            f"""
            WITH ranked AS (
              SELECT p.paper_id, p.published_at, s.curated_order,
                     ROW_NUMBER() OVER (
                       PARTITION BY COALESCE(s.identity_key, p.paper_id)
                       ORDER BY s.curated_order NULLS LAST, p.published_at DESC, p.paper_id
                     ) AS alias_rank
              {filtered}
            ), page AS (
              SELECT * FROM ranked WHERE alias_rank=1
              ORDER BY curated_order NULLS LAST, published_at DESC, paper_id LIMIT ? OFFSET ?
            )
            SELECT p.*, s.translation_source, s.synopsis_vi, s.license, page.curated_order
            FROM page JOIN learning_papers p USING (paper_id)
            LEFT JOIN learning_paper_sources s USING (paper_id)
            ORDER BY page.curated_order NULLS LAST, page.published_at DESC, page.paper_id
        """,
            (*params, limit, offset),
        ).fetchall()
    items = []
    for row in rows:
        item = serialize_paper(row)
        item["curated"] = item.pop("curated_order") is not None
        items.append(item)
    end = offset + len(items)
    return dict(
        kind="paper",
        items=items,
        count=len(items),
        total=total,
        next_offset=end if end < total else None,
    )
