"""Resolve a public catalog selection before adding it to a learner's private queue."""

from contextlib import closing
from urllib.parse import urlsplit

from fastapi import HTTPException

from risk_dashboard.modules.learning.application.paper_catalog import ensure_curated_papers
from risk_dashboard.modules.learning.crawlers.common import open_catalog_db
from risk_dashboard.modules.learning.crawlers.paper_store import serialize_paper
from risk_dashboard.modules.learning.research.sources import normalize


def selected_paper(paper_id):
    with closing(open_catalog_db()) as db:
        ensure_curated_papers(db)
        row = db.execute(
            """SELECT p.*, s.translation_source, s.license, s.curated_order
               FROM learning_papers p LEFT JOIN learning_paper_sources s USING(paper_id)
               WHERE p.paper_id=? AND p.is_active=1""",
            (paper_id,),
        ).fetchone()
    if row is None:
        raise HTTPException(404, "Bài nghiên cứu này chưa có trong danh mục hiện tại.")
    paper = serialize_paper(row)
    url = paper.get("url") or ""
    try:
        parts = urlsplit(url)
        public_link = (
            parts.scheme in {"https", "http"}
            and parts.hostname
            and not parts.username
            and not parts.password
        )
    except ValueError:
        public_link = False
    return {
        "id": paper["paper_id"],
        "title": paper["title"],
        "authors": paper["authors"],
        "year": int(paper["published_at"][:4])
        if (paper.get("published_at") or "")[:4].isdigit()
        else None,
        "url": url if public_link else None,
        "translation_source": paper.get("translation_source"),
        "job_source": normalize(paper["translation_source"])
        if paper.get("translation_source")
        else None,
        "license": paper.get("license"),
        "source_language": paper.get("language")
        if paper.get("curated_order") is not None
        else None,
    }
