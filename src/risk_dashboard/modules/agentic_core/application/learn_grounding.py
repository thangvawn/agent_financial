"""Curriculum, book, paper, video, and personal-shelf grounding for the Learn specialist."""
from __future__ import annotations

import json
import re
import unicodedata
from typing import Any

from risk_dashboard.modules.learning.infrastructure.catalog_reader import SqliteLearningCatalog
from risk_dashboard.modules.learning.infrastructure.personal_library import PersonalLibrary
from risk_dashboard.platform.database import open_app_state_db

_STOP_WORDS = frozenset(
    "toi minh ban cho xin hoi nao gi ve la va cua nhung cac khoa hoc tai lieu sach bai nay co nen "
    "muon duoc voi trong sinh vien for the and with what which about hi hey hello chao alo ok "
    "oke cam on thanks thank vang da".split()
)


def _fold(text: str) -> str:
    decomposed = unicodedata.normalize("NFD", text.casefold().replace("đ", "d"))
    return "".join(c for c in decomposed if not unicodedata.combining(c))


def _extract_terms(prompt: str) -> list[str]:
    terms: list[str] = []
    for tok in re.findall(r"[a-z0-9\-]+", _fold(prompt)):
        if len(tok) >= 2 and tok not in _STOP_WORDS and tok not in terms:
            terms.append(tok)
    return terms[:6]


def _score_row(terms: list[str], *fields: Any) -> int:
    if not terms:
        return 0
    hay = _fold(" ".join(str(f or "") for f in fields))
    return sum(1 for t in terms if t in hay)


def _rank_rows(rows: list[Any], terms: list[str], limit: int, keys: tuple[str, ...]) -> list[Any]:
    if not terms:
        return rows[:limit]
    scored = sorted(
        ((_score_row(terms, *(r[k] for k in keys)), idx, r) for idx, r in enumerate(rows)),
        key=lambda item: (-item[0], item[1]),
    )
    matched = [r for score, _, r in scored if score > 0]
    return (matched or rows)[:limit]


def _should_discover_papers(prompt: str, terms: list[str], hits: int) -> bool:
    if not terms or len(prompt.strip()) < 8 or hits >= 2:
        return False
    folded = _fold(prompt)
    if "bao nhieu khoa" in folded and not any(
        k in folded for k in ("paper", "nghien cuu", "tai lieu", "bai bao")
    ):
        return False
    return True


def _load_catalog_items(terms: list[str], prompt: str = "") -> dict[str, Any]:
    out: dict[str, Any] = {}
    try:
        with open_app_state_db() as conn:
            for key, tbl in (
                ("total_books", "learning_books"),
                ("total_papers", "learning_papers"), ("total_videos", "learning_videos"),
            ):
                sql = f"SELECT COUNT(*) FROM {tbl} WHERE is_active=1"
                out[key] = conn.execute(sql).fetchone()[0]
            b_rows = conn.execute(
                "SELECT book_id, title, author, description, url FROM learning_books "
                "WHERE is_active=1 ORDER BY fetched_at DESC LIMIT 12"
            ).fetchall()
            out["books"] = [
                {"book_id": r["book_id"], "title": r["title"], "author": r["author"],
                 "description": str(r["description"] or "")[:140], "url": r["url"]}
                for r in _rank_rows(b_rows, terms, 6, ("title", "author", "description"))
            ]
            p_rows = conn.execute(
                "SELECT paper_id, title, abstract, url FROM learning_papers "
                "WHERE is_active=1 ORDER BY fetched_at DESC LIMIT 120"
            ).fetchall()
            matched = [
                {"paper_id": r["paper_id"], "title": r["title"],
                 "abstract": str(r["abstract"] or "")[:180], "url": r["url"]}
                for r in _rank_rows(p_rows, terms, 5, ("title", "abstract"))
            ]
            hits = sum(1 for r in p_rows if _score_row(terms, r["title"], r["abstract"]) > 0)
            if _should_discover_papers(prompt, terms, hits):
                from risk_dashboard.modules.learning.application.paper_discovery import (
                    merge_discovered_papers,
                )

                matched = merge_discovered_papers(prompt, matched, out)
            out["matched_papers"] = matched
            v_rows = conn.execute(
                "SELECT video_id, title, channel, description, url FROM learning_videos "
                "WHERE is_active=1 ORDER BY fetched_at DESC LIMIT 30"
            ).fetchall()
            out["matched_videos"] = [
                {"video_id": r["video_id"], "title": r["title"], "channel": r["channel"],
                 "url": r["url"]}
                for r in _rank_rows(v_rows, terms, 4, ("title", "channel", "description"))
            ]
    except Exception:
        pass
    return out


def build_learn_evidence(
    ctx, owner: str, prompt: str = ""
) -> tuple[str, dict[str, Any], list[dict[str, Any]]]:
    subject = getattr(ctx, "topic", "").strip() or "Học viện Northstar"
    ctx_courses = list(getattr(ctx, "courses", None) or [])
    evidence: dict[str, Any] = {"view": ctx.model_dump(exclude={"courses"})}
    # Fetch exactly the course set displayed by Learn Hub, including built-in courses
    # missing from older catalog databases. CMS micro-lessons are separate resources.
    from risk_dashboard.modules.learning.api.public import learning_catalog

    result = learning_catalog(kind="course", limit=100, topic=None, tier=None, language=None)
    courses = []
    lessons = []
    lesson_id = getattr(ctx, "lesson_id", "").strip()
    course_id = getattr(ctx, "course_id", "").strip()
    terms = _extract_terms(prompt)
    for row in result["items"]:
        resource_id = row["course_id"]
        sections = row.get("sections") or row.get("sections_json") or []
        if isinstance(sections, str):
            try:
                sections = json.loads(sections)
            except ValueError:
                sections = []
        if not sections:
            sections = [{"lessons": [{"lesson_id": f"{resource_id}-l1", "title": row["title"]}]}]
        course_lessons = [item for section in sections for item in section.get("lessons", [])]
        item = {"course_id": resource_id, "title": row["title"], "provider": row.get("provider"),
                "description": str(row.get("description") or "")[:160], "url": row.get("url"),
                "lesson_count": len(course_lessons)}
        courses.append(item)
        if course_id and course_id in (resource_id, row.get("external_id")):
            evidence["active_course"] = item
            subject = item["title"]
        for lesson in course_lessons:
            brief = {"lesson_id": lesson.get("lesson_id"), "title": lesson.get("title"),
                     "course_id": resource_id}
            lessons.append(brief)
            if lesson_id and lesson_id == brief["lesson_id"]:
                evidence["active_lesson"] = brief
    if not courses and ctx_courses:
        courses = ctx_courses
    evidence.update(courses=courses, curated_courses=courses, total_courses=len(courses))
    if result["items"]:
        evidence["total_lessons"] = len(lessons)
    elif ctx_courses and all(isinstance(item.get("lesson_count"), int) for item in ctx_courses):
        evidence["total_lessons"] = sum(item["lesson_count"] for item in ctx_courses)
    evidence["lessons"] = _rank_rows(lessons, terms, 12, ("title",))
    if lesson_id and evidence.get("active_lesson"):
        subject = evidence["active_lesson"]["title"] or subject
        try:
            article = SqliteLearningCatalog().get_lesson(lesson_id=lesson_id)
            evidence["active_lesson"].update(summary=article.summary, tier=article.tier)
        except (KeyError, ValueError):
            pass
    evidence.update(_load_catalog_items(terms, prompt))
    if owner:
        try:
            shelf = (PersonalLibrary().list(owner).get("items") or [])[:6]
            if shelf:
                evidence["personal_shelf"] = [
                    {"title": x.get("title"), "author": x.get("author"),
                     "doc_type": x.get("doc_type")} for x in shelf
                ]
        except Exception:
            pass
    citations: list[dict[str, Any]] = []
    if terms:
        seen_urls: set[str] = set()
        fresh_titles = set(evidence.get("newly_added_papers") or ())
        for bucket in ("curated_courses", "books", "matched_papers", "matched_videos"):
            for item in evidence.get(bucket) or []:
                url = str(item.get("url") or "").strip()
                title = str(item.get("title") or bucket)
                hit = _score_row(terms, title, item.get("description"), item.get("abstract")) > 0
                if (hit or title in fresh_titles) and url.startswith(("http://", "https://")):
                    if url not in seen_urls:
                        seen_urls.add(url)
                        citations.append({"label": title[:72], "url": url})
                        if len(citations) >= 3:
                            return subject, evidence, citations
    return subject, evidence, citations
