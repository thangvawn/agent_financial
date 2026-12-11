"""Keep publisher identities stable across curation, scheduled crawls and discovery."""

from __future__ import annotations

import json
import re
import sqlite3

from risk_dashboard.modules.learning.research.sources import ARXIV, normalize

from .common import ResourceRow, utc_now_iso


def translation_source(source, external_id, url, pdf_url=None) -> str | None:
    """Return the public identifier accepted by Research Hub's import endpoint."""
    candidates = [url, pdf_url]
    if source in {"arxiv", "joss"}:
        candidates.insert(0, external_id)
    result = None
    for candidate in candidates:
        if not isinstance(candidate, str):
            continue
        # Older Atom feeds published http links. Only normalize uses this value.
        value = candidate.removeprefix("http://")
        if value != candidate:
            value = "https://" + value
        try:
            kind, raw = normalize(value).split(":", 1)
        except ValueError:
            continue
        if result is None or (
            kind == "arxiv" and re.sub(r"v\d+$", "", raw) == result and raw != result
        ):
            result = raw
    return result


def _identity(raw: str | None) -> str | None:
    return re.sub(r"v\d+$", "", raw) if raw else None


def _arxiv_version(identifier):
    match = re.search(r"v(\d+)$", identifier or "")
    return int(match[1]) if match else 0


def _read_list(value) -> list:
    try:
        decoded = json.loads(value or "[]")
        return decoded if isinstance(decoded, list) else []
    except (ValueError, TypeError):
        return []


def index_existing_papers(conn):
    """Index legacy publisher URLs, retaining every existing resource and its links."""
    rows = conn.execute("""
        SELECT p.paper_id, p.source, p.external_id, p.url, p.pdf_url FROM learning_papers p
        LEFT JOIN learning_paper_sources s USING (paper_id) WHERE s.paper_id IS NULL
    """)
    for paper_id, source, ext, url, pdf in rows:
        raw = translation_source(source, ext, url, pdf)
        if raw:
            conn.execute(
                "INSERT INTO learning_paper_sources(paper_id, identity_key, translation_source) "
                "VALUES (?, ?, ?)",
                (paper_id, _identity(raw), raw),
            )


def ensure_identity_index(conn):
    # The first paper writer may be the crawler, before anyone has opened the catalog.
    key = "learning.paper-identities.v1"
    if not conn.execute("SELECT 1 FROM app_kv WHERE key=?", (key,)).fetchone():
        index_existing_papers(conn)
        conn.execute("INSERT OR IGNORE INTO app_kv(key, value) VALUES (?, '1')", (key,))


def upsert_paper(conn: sqlite3.Connection, row: ResourceRow, *, curated_order=None, license=None):
    """Return actual DB id so that OpenAlex aliases link to the existing paper."""
    if not conn.in_transaction:
        conn.execute("BEGIN IMMEDIATE")
    ensure_identity_index(conn)
    fields = row.fields
    raw = translation_source(
        row.source,
        fields.get("publisher_id") or row.external_id,
        row.url,
        fields.get("pdf_url"),
    )
    if not raw and fields.get("doi"):
        raw = translation_source(row.source, None, fields["doi"])
    identity = _identity(raw)
    old = conn.execute(
        """
        SELECT p.*, s.translation_source, s.curated_order FROM learning_papers p
        LEFT JOIN learning_paper_sources s USING (paper_id)
        WHERE p.paper_id IN (SELECT paper_id FROM learning_paper_sources WHERE identity_key=?)
           OR (p.source=? AND p.external_id=?)
        ORDER BY p.is_active DESC, s.curated_order NULLS LAST, p.paper_id LIMIT 1
    """,
        (identity, row.source, row.external_id),
    ).fetchone()

    topics = row.normalized_topics()
    values = dict(
        title=row.title,
        url=row.url,
        language=row.language,
        authors_json=fields.get("authors_json") or "[]",
        abstract=fields.get("abstract"),
        pdf_url=fields.get("pdf_url"),
        published_at=fields.get("published_at"),
        tier=row.resolved_tier(),
        category=fields.get("category"),
        citation_count=fields.get("citation_count"),
    )
    if old:
        paper_id = old["paper_id"]
        old_topics = _read_list(old["topics_json"])
        topics = list(dict.fromkeys([*old_topics, *topics]))
        # Secondary indexes and compact seed records can omit or truncate publisher metadata.
        previous = old["translation_source"]
        same_feed = (
            curated_order is None
            and old["source"] == row.source
            and old["external_id"] == row.external_id
        )
        # Preserve complete publisher data when a secondary index adds this work.
        # An authoritative refresh from the same feed can correct a title or abstract.
        newer_or_same = not (
            previous
            and previous != identity
            and raw != previous
            and (raw == identity or not raw or _arxiv_version(raw) < _arxiv_version(previous))
        )
        values = {
            k: v
            for k, v in values.items()
            if v not in (None, "", "[]")
            and v != old[k]
            and (
                old[k] in (None, "", "[]")
                or (same_feed and newer_or_same and k != "citation_count")
            )
        }
        citations = fields.get("citation_count")
        if citations is not None and citations > (old["citation_count"] or 0):
            values["citation_count"] = citations
        if old_topics != topics:
            values["topics_json"] = json.dumps(topics, ensure_ascii=False)
        if values:
            sets = ", ".join(f"{k}=?" for k in values)
            conn.execute(
                f"UPDATE learning_papers SET {sets} WHERE paper_id=?", (*values.values(), paper_id)
            )
        status = "updated"
    else:
        paper_id = row.resource_id
        values.update(
            paper_id=paper_id,
            source=row.source,
            external_id=row.external_id,
            topics_json=json.dumps(topics, ensure_ascii=False),
            fetched_at=utc_now_iso(),
        )
        conn.execute(
            f"INSERT INTO learning_papers({', '.join(values)}) "
            f"VALUES ({', '.join('?' for _ in values)})",
            tuple(values.values()),
        )
        status = "inserted"
    previous = old["translation_source"] if old else None
    if raw and (not previous or _identity(previous) == identity):
        if previous and _identity(previous) == identity and previous != identity:
            # Preserve a pinned version, unless the publisher supplies a newer one.
            if raw == identity or _arxiv_version(raw) < _arxiv_version(previous):
                raw = previous
        conn.execute(
            """
            INSERT INTO learning_paper_sources
              (paper_id,identity_key,translation_source,curated_order,synopsis_vi,license)
            VALUES (?, ?, ?, ?, ?, ?)
            ON CONFLICT(paper_id) DO UPDATE SET
              translation_source=excluded.translation_source, identity_key=excluded.identity_key,
              curated_order=COALESCE(excluded.curated_order,curated_order),
              synopsis_vi=COALESCE(excluded.synopsis_vi,synopsis_vi),
              license=COALESCE(license,excluded.license)
        """,
            (
                paper_id,
                identity,
                raw,
                curated_order,
                fields.get("abstract") if curated_order is not None else None,
                license,
            ),
        )
    conn.executemany(
        "INSERT OR IGNORE INTO learning_resource_topics(resource_kind,resource_id,topic_id) "
        "VALUES ('paper', ?, ?)",
        [(paper_id, topic) for topic in row.normalized_topics()],
    )
    return status, paper_id


def serialize_paper(row):
    data = dict(row)
    for field in ("topics", "authors"):
        data[field] = _read_list(data.pop(field + "_json"))
    data["translation_source"] = data.get("translation_source") or translation_source(
        data["source"],
        data["external_id"],
        data["url"],
        data["pdf_url"],
    )
    raw = data["translation_source"]
    if raw and re.fullmatch(ARXIV, raw):
        # The reader and translator must select the same arXiv revision when
        # the item has been enriched by another feed.
        if data["source"] == "arxiv" or _identity(
            translation_source("", None, data["url"])
        ) == _identity(raw):
            data["url"] = "https://arxiv.org/abs/" + raw
        linked_pdf = translation_source("", None, data["pdf_url"])
        if (
            data["source"] == "arxiv"
            or not data["pdf_url"]
            or _identity(linked_pdf) == _identity(raw)
        ):
            data["pdf_url"] = "https://arxiv.org/pdf/" + raw
    return data
