from __future__ import annotations

import dataclasses
from typing import Any

from risk_dashboard.modules.admin_cms.domain.entities import CmsContentItem, CmsContentVersion, utc_now_iso
from risk_dashboard.modules.admin_cms.infrastructure.repositories.sqlite import SqliteAdminCmsRepository
from risk_dashboard.modules.learning.domain.entities import (
    LearningCourse,
    LearningGlossaryTerm,
    LearningLesson,
    LearningPath,
    LearningQuizQuestion,
)
from risk_dashboard.modules.learning.domain.ports import LearningCatalogReader
from risk_dashboard.modules.learning.infrastructure.catalog import (
    CONTEXT_TRIGGER_TO_LESSON,
    COURSE_LESSON_ALIASES,
    COURSES,
    LESSONS,
    PATHS,
)


def serialize_course(course: LearningCourse) -> dict[str, Any]:
    return {
        "course_id": course.course_id,
        "title": course.title,
        "description": course.description,
        "tier": course.tier,
        "lesson_ids": list(course.lesson_ids),
        "status": course.status,
    }


def deserialize_course(payload: dict[str, Any]) -> LearningCourse:
    return LearningCourse(
        course_id=str(payload["course_id"]),
        title=str(payload["title"]),
        description=str(payload["description"]),
        tier=str(payload["tier"]),
        lesson_ids=[str(item) for item in payload.get("lesson_ids", [])],
        status=str(payload.get("status", "published")),
    )


def serialize_path(path: LearningPath) -> dict[str, Any]:
    return {
        "path_id": path.path_id,
        "title": path.title,
        "persona_segment": path.persona_segment,
        "lesson_ids": list(path.lesson_ids),
        "description": path.description,
        "status": path.status,
    }


def deserialize_path(payload: dict[str, Any]) -> LearningPath:
    return LearningPath(
        path_id=str(payload["path_id"]),
        title=str(payload["title"]),
        persona_segment=str(payload["persona_segment"]),
        lesson_ids=[str(item) for item in payload.get("lesson_ids", [])],
        description=str(payload["description"]),
        status=str(payload.get("status", "published")),
    )


def serialize_lesson(lesson: LearningLesson) -> dict[str, Any]:
    return {
        "lesson_id": lesson.lesson_id,
        "title": lesson.title,
        "summary": lesson.summary,
        "tier": lesson.tier,
        "content_type": lesson.content_type,
        "estimated_minutes": lesson.estimated_minutes,
        "body": list(lesson.body),
        "glossary": [{"term": item.term, "definition": item.definition} for item in lesson.glossary],
        "quiz_questions": [
            {
                "question_id": item.question_id,
                "prompt": item.prompt,
                "options": list(item.options),
                "correct_answer": item.correct_answer,
                "explanation": item.explanation,
            }
            for item in lesson.quiz_questions
        ],
        "next_lesson_id": lesson.next_lesson_id,
        "status": lesson.status,
    }


def deserialize_lesson(payload: dict[str, Any]) -> LearningLesson:
    return LearningLesson(
        lesson_id=str(payload["lesson_id"]),
        title=str(payload["title"]),
        summary=str(payload["summary"]),
        tier=str(payload["tier"]),
        content_type=str(payload["content_type"]),
        estimated_minutes=int(payload["estimated_minutes"]),
        body=[str(item) for item in payload.get("body", [])],
        glossary=[
            LearningGlossaryTerm(term=str(item["term"]), definition=str(item["definition"]))
            for item in payload.get("glossary", [])
        ],
        quiz_questions=[
            LearningQuizQuestion(
                question_id=str(item["question_id"]),
                prompt=str(item["prompt"]),
                options=[str(option) for option in item.get("options", [])],
                correct_answer=str(item["correct_answer"]),
                explanation=str(item["explanation"]),
            )
            for item in payload.get("quiz_questions", [])
        ],
        next_lesson_id=str(payload["next_lesson_id"]) if payload.get("next_lesson_id") else None,
        status=str(payload.get("status", "published")),
    )


class SqliteLearningCatalog(LearningCatalogReader):
    def __init__(
        self,
        content_ops_repo: SqliteAdminCmsRepository | None = None,
    ) -> None:
        self.content_ops_repo = content_ops_repo or SqliteAdminCmsRepository()
        ensure_learning_catalog_seeded(self.content_ops_repo)

    def get_course(self, *, course_id: str) -> LearningCourse:
        return self._resolve_course(course_id)

    def get_path(self, *, path_id: str) -> LearningPath:
        return self._resolve_path(path_id)

    def get_lesson(self, *, lesson_id: str) -> LearningLesson:
        return self._resolve_lesson(lesson_id)

    def get_path_for_persona(self, *, persona_segment: str, primary_route: str) -> LearningPath:
        if primary_route == "financial_health":
            return self.get_path(path_id="financial-health-foundations")
        mapping = {
            "starter": "starter-foundations",
            "household_manager": "financial-health-foundations",
            "beginner_investor": "guided-investing-foundations",
            "advanced_pro": "market-context-fast-track",
            "diaspora_vn": "diaspora-crossborder-foundations",
        }
        return self.get_path(path_id=mapping.get(persona_segment, "starter-foundations"))

    def get_context_lesson_id(self, *, trigger: str) -> str:
        explainer = self.get_context_explainer(trigger=trigger)
        if explainer is not None and explainer["linked_lesson_ids"]:
            lesson_id = str(explainer["linked_lesson_ids"][0])
            self.get_lesson(lesson_id=lesson_id)
            return lesson_id
        lesson_id = CONTEXT_TRIGGER_TO_LESSON.get(trigger, "money-basics-101")
        self.get_lesson(lesson_id=lesson_id)
        return lesson_id

    def list_courses(self) -> list[LearningCourse]:
        content_ops_published = _published_by_slug(
            self.content_ops_repo.list_published_content(content_type="course"),
            lambda item, payload: _course_from_content_ops(item=item, payload=payload),
        )
        if not content_ops_published:
            ensure_learning_catalog_seeded(self.content_ops_repo)
            content_ops_published = _published_by_slug(
                self.content_ops_repo.list_published_content(content_type="course"),
                lambda item, payload: _course_from_content_ops(item=item, payload=payload),
            )
        return list(content_ops_published.values())

    def list_paths(self) -> list[LearningPath]:
        content_ops_published = _published_by_slug(
            self.content_ops_repo.list_published_content(content_type="path"),
            lambda item, payload: _path_from_content_ops(item=item, payload=payload),
        )
        if not content_ops_published:
            ensure_learning_catalog_seeded(self.content_ops_repo)
            content_ops_published = _published_by_slug(
                self.content_ops_repo.list_published_content(content_type="path"),
                lambda item, payload: _path_from_content_ops(item=item, payload=payload),
            )
        return list(content_ops_published.values())

    def list_lessons(self) -> list[LearningLesson]:
        content_ops_published = _published_by_slug(
            self.content_ops_repo.list_published_content(content_type="lesson"),
            lambda item, payload: self._lesson_from_content_ops(item=item, payload=payload),
        )
        if not content_ops_published:
            ensure_learning_catalog_seeded(self.content_ops_repo)
            content_ops_published = _published_by_slug(
                self.content_ops_repo.list_published_content(content_type="lesson"),
                lambda item, payload: self._lesson_from_content_ops(item=item, payload=payload),
            )
        return list(content_ops_published.values())

    def _resolve_course(self, course_id: str) -> LearningCourse:
        content_ops_document = self.content_ops_repo.find_published_content(content_type="course", slug=course_id)
        if content_ops_document is None:
            ensure_learning_catalog_seeded(self.content_ops_repo)
            content_ops_document = self.content_ops_repo.find_published_content(content_type="course", slug=course_id)
        if content_ops_document is not None:
            item, version = content_ops_document
            return _course_from_content_ops(item=item, payload=version.payload)
        raise KeyError(course_id)

    def _resolve_path(self, path_id: str) -> LearningPath:
        content_ops_document = self.content_ops_repo.find_published_content(content_type="path", slug=path_id)
        if content_ops_document is None:
            ensure_learning_catalog_seeded(self.content_ops_repo)
            content_ops_document = self.content_ops_repo.find_published_content(content_type="path", slug=path_id)
        if content_ops_document is not None:
            item, version = content_ops_document
            return _path_from_content_ops(item=item, payload=version.payload)
        raise KeyError(path_id)

    def _resolve_lesson(self, lesson_id: str) -> LearningLesson:
        # 1. Direct match in content ops
        content_ops_document = self.content_ops_repo.find_published_content(content_type="lesson", slug=lesson_id)
        if content_ops_document is None:
            ensure_learning_catalog_seeded(self.content_ops_repo)
            content_ops_document = self.content_ops_repo.find_published_content(content_type="lesson", slug=lesson_id)
        if content_ops_document is not None:
            item, version = content_ops_document
            return self._lesson_from_content_ops(item=item, payload=version.payload)

        # 2. Check alias mapping (e.g. fin-101-l1 -> money-basics-101)
        target_slug = COURSE_LESSON_ALIASES.get(lesson_id)
        if target_slug:
            content_ops_document = self.content_ops_repo.find_published_content(content_type="lesson", slug=target_slug)
            if content_ops_document is None:
                ensure_learning_catalog_seeded(self.content_ops_repo)
                content_ops_document = self.content_ops_repo.find_published_content(content_type="lesson", slug=target_slug)
            if content_ops_document is not None:
                item, version = content_ops_document
                lesson = self._lesson_from_content_ops(item=item, payload=version.payload)
                return dataclasses.replace(lesson, lesson_id=lesson_id)
            if target_slug in LESSONS:
                return dataclasses.replace(LESSONS[target_slug], lesson_id=lesson_id)

        # 3. Direct match in static LESSONS
        if lesson_id in LESSONS:
            return LESSONS[lesson_id]

        raise KeyError(lesson_id)

    def get_context_explainer(self, *, trigger: str) -> dict[str, Any] | None:
        document = self.content_ops_repo.find_published_content(content_type="contextual_explainer", slug=trigger)
        if document is None:
            return None
        item, version = document
        payload = version.payload
        linked_lesson_ids = [str(value) for value in payload.get("linked_lesson_ids", []) if value]
        return {
            "explainer_id": item.slug,
            "title": str(payload.get("title") or item.title),
            "body": _coerce_str_list(payload.get("body") or payload.get("body_json")),
            "linked_lesson_ids": linked_lesson_ids,
            "guardrail_note": str(payload.get("guardrail_note") or ""),
        }

    def _lesson_from_content_ops(self, *, item, payload: dict[str, Any]) -> LearningLesson:
        glossary = _resolve_glossary_terms(
            content_ops_repo=self.content_ops_repo,
            glossary_payload=payload.get("glossary"),
            glossary_refs=payload.get("glossary_refs"),
        )
        return LearningLesson(
            lesson_id=str(payload.get("lesson_id") or item.slug),
            title=str(payload.get("title") or item.title),
            summary=str(payload.get("summary") or payload.get("description") or ""),
            tier=str(payload.get("tier") or "financial_basics"),
            content_type=str(payload.get("content_type") or "micro_lesson"),
            estimated_minutes=int(payload.get("estimated_minutes") or 3),
            body=_coerce_str_list(payload.get("body") or payload.get("body_json")),
            glossary=glossary,
            quiz_questions=_resolve_quiz_questions(payload),
            next_lesson_id=str(payload["next_lesson_id"]) if payload.get("next_lesson_id") else None,
            status="published",
        )


def ensure_learning_catalog_seeded(repo: SqliteAdminCmsRepository) -> None:
    list_items_fn = getattr(repo, "list_items", None)
    existing_published_keys: set[tuple[str, str]] | None = None
    existing_ids: set[str] | None = None
    if callable(list_items_fn):
        existing_items = list_items_fn()
        existing_published_keys = {
            (item.content_type, item.slug)
            for item in existing_items
            if item.workflow_state == "published" and item.published_version is not None
        }
        existing_ids = {item.content_id for item in existing_items}

    def _already_seeded(content_type: str, slug: str) -> bool:
        if existing_published_keys is None or existing_ids is None:
            return False
        return (content_type, slug) in existing_published_keys or f"seed_learning_{content_type}_{slug}" in existing_ids

    for lesson in LESSONS.values():
        if not _already_seeded("lesson", lesson.lesson_id):
            _seed_published_content(
                repo=repo,
                content_type="lesson",
                slug=lesson.lesson_id,
                title=lesson.title,
                payload=serialize_lesson(lesson),
            )
    for course in COURSES.values():
        if not _already_seeded("course", course.course_id):
            _seed_published_content(
                repo=repo,
                content_type="course",
                slug=course.course_id,
                title=course.title,
                payload=serialize_course(course),
            )
    for path in PATHS.values():
        if not _already_seeded("path", path.path_id):
            _seed_published_content(
                repo=repo,
                content_type="path",
                slug=path.path_id,
                title=path.title,
                payload=serialize_path(path),
            )
    for trigger, lesson_id in CONTEXT_TRIGGER_TO_LESSON.items():
        if not _already_seeded("contextual_explainer", trigger):
            lesson = LESSONS.get(lesson_id)
            _seed_published_content(
                repo=repo,
                content_type="contextual_explainer",
                slug=trigger,
                title=f"{trigger.replace('_', ' ').title()} explainer",
                payload={
                    "surface": "learning",
                    "title": f"{trigger.replace('_', ' ').title()} explainer",
                    "body": [lesson.summary if lesson is not None else "Contextual learning explainer."],
                    "linked_lesson_ids": [lesson_id],
                    "guardrail_note": "Educational context only; not individualized financial advice.",
                },
            )


def _seed_published_content(
    *,
    repo: SqliteAdminCmsRepository,
    content_type: str,
    slug: str,
    title: str,
    payload: dict[str, Any],
) -> None:
    if repo.find_published_content(content_type=content_type, slug=slug) is not None:
        return
    content_id = f"seed_learning_{content_type}_{slug}"
    if repo.get_item(content_id=content_id) is not None:
        return
    now = utc_now_iso()
    item = CmsContentItem(
        content_id=content_id,
        content_type=content_type,
        slug=slug,
        title=title,
        locale="vi-VN",
        owner_team="education",
        risk_category="education",
        workflow_state="published",
        current_version=1,
        published_version=1,
        created_by="system_seed",
        updated_by="system_seed",
        created_at=now,
        updated_at=now,
    )
    version = CmsContentVersion(
        version_id=f"{content_id}_v1",
        content_id=content_id,
        version_number=1,
        payload=payload,
        status="published",
        origin="system_seed",
        change_summary="Seed default learning catalog into Content Ops runtime store.",
        created_by="system_seed",
        reviewed_by="system_seed",
        published_by="system_seed",
        created_at=now,
        published_at=now,
    )
    repo.save_item(item)
    repo.save_version(version)


def _course_from_content_ops(*, item, payload: dict[str, Any]) -> LearningCourse:
    return LearningCourse(
        course_id=str(payload.get("course_id") or item.slug),
        title=str(payload.get("title") or item.title),
        description=str(payload.get("description") or payload.get("summary") or ""),
        tier=str(payload.get("tier") or "financial_basics"),
        lesson_ids=[str(value) for value in payload.get("lesson_ids", []) if value],
        status="published",
    )


def _published_by_slug(rows: list[tuple[Any, Any]], factory) -> dict[str, Any]:
    published: dict[str, Any] = {}
    for item, version in rows:
        if item.slug in published:
            continue
        published[item.slug] = factory(item, version.payload)
    return published


def _path_from_content_ops(*, item, payload: dict[str, Any]) -> LearningPath:
    return LearningPath(
        path_id=str(payload.get("path_id") or item.slug),
        title=str(payload.get("title") or item.title),
        persona_segment=str(payload.get("persona_segment") or "starter"),
        lesson_ids=[str(value) for value in payload.get("lesson_ids", []) if value],
        description=str(payload.get("description") or payload.get("summary") or ""),
        status="published",
    )


def _coerce_str_list(value: Any) -> list[str]:
    if value is None:
        return []
    if isinstance(value, str):
        return [value]
    if isinstance(value, list):
        return [str(item) for item in value if str(item).strip()]
    return [str(value)]


def _resolve_glossary_terms(
    *,
    content_ops_repo: SqliteAdminCmsRepository,
    glossary_payload: Any,
    glossary_refs: Any,
) -> list[LearningGlossaryTerm]:
    if isinstance(glossary_payload, list) and glossary_payload:
        return [
            LearningGlossaryTerm(
                term=str(item.get("term") or item.get("title") or ""),
                definition=str(item.get("definition") or item.get("short_definition") or item.get("long_definition") or ""),
            )
            for item in glossary_payload
            if isinstance(item, dict) and str(item.get("term") or item.get("title") or "").strip()
        ]
    terms: list[LearningGlossaryTerm] = []
    if not isinstance(glossary_refs, list):
        return terms
    for ref in glossary_refs:
        document = content_ops_repo.find_published_content(content_type="glossary_term", slug=str(ref))
        if document is None:
            continue
        item, version = document
        payload = version.payload
        definition = str(payload.get("short_definition") or payload.get("long_definition") or "")
        terms.append(LearningGlossaryTerm(term=str(payload.get("term") or item.title), definition=definition))
    return terms


def _resolve_quiz_questions(payload: dict[str, Any]) -> list[LearningQuizQuestion]:
    raw_questions = payload.get("quiz_questions") or payload.get("questions_json") or []
    if not isinstance(raw_questions, list):
        return []
    questions: list[LearningQuizQuestion] = []
    for item in raw_questions:
        if not isinstance(item, dict):
            continue
        prompt = str(item.get("prompt") or "").strip()
        if not prompt:
            continue
        questions.append(
            LearningQuizQuestion(
                question_id=str(item.get("question_id") or f"quiz-{len(questions) + 1}"),
                prompt=prompt,
                options=[str(option) for option in item.get("options", []) if str(option).strip()],
                correct_answer=str(item.get("correct_answer") or ""),
                explanation=str(item.get("explanation") or ""),
            )
        )
    return questions
