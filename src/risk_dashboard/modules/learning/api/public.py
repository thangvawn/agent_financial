from __future__ import annotations

import mimetypes
from pathlib import Path
from typing import Annotated, Literal
from urllib.parse import quote

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field

from risk_dashboard.app.config.settings import get_settings
from risk_dashboard.modules.auth.application.dependencies import (
    resolve_principal,
    resolve_surface_principal,
    validate_guest_session_id,
)
from risk_dashboard.modules.auth.schemas.principal import AuthPrincipal
from risk_dashboard.modules.learning.application.checkpoint_service import LearningCheckpointService
from risk_dashboard.modules.learning.application.video_agent_service import VideoLearningAgentService
from risk_dashboard.modules.learning.application.services import (
    CompleteLearningLesson,
    GetContextRecommendation,
    GetLearningHome,
    GetLearningLesson,
    SeedLearningHome,
    SubmitLearningQuiz,
)
from risk_dashboard.modules.learning.infrastructure.catalog_reader import SqliteLearningCatalog
from risk_dashboard.modules.learning.infrastructure.repositories.sqlite import SqliteLearningHomeRepository
from risk_dashboard.modules.learning.schemas.agent_tools import (
    GetQuizItemOutput,
    GradeCheckpointInput,
    GradeCheckpointOutput,
    UpdateProgressInput,
    UpdateProgressOutput,
)
from risk_dashboard.modules.learning.schemas.requests import (
    LearningQuizSubmitRequest,
)
from risk_dashboard.modules.learning.schemas.responses import (
    LearningAssetItemResponse,
    LearningAssetListResponse,
    LearningContextResponse,
    LearningHomeResponse,
    LearningLessonResponse,
    LearningQuizSubmitResponse,
)
from risk_dashboard.modules.learning.schemas.video_agent import (
    VideoAgentAskRequest,
    VideoAgentAskResponse,
    VideoAgentCheckpointResponse,
    VideoAgentGradeRequest,
    VideoAgentGradeResponse,
    VideoAgentPrepareRequest,
    VideoAgentPrepareResponse,
    VideoAgentStatusResponse,
)

router = APIRouter(prefix="/learning")


def _repo() -> SqliteLearningHomeRepository:
    return SqliteLearningHomeRepository()


def _catalog() -> SqliteLearningCatalog:
    return SqliteLearningCatalog()


def _video_agent() -> VideoLearningAgentService:
    return VideoLearningAgentService(catalog=_catalog())


VIDEO_EXTENSIONS = {
    ".mp4",
    ".webm",
    ".mov",
    ".m4v",
    ".avi",
    ".mkv",
    ".mpg",
    ".mpeg",
    ".wmv",
    ".flv",
    ".3gp",
}
AUDIO_EXTENSIONS = {
    ".mp3",
    ".wav",
    ".m4a",
    ".aac",
    ".ogg",
    ".oga",
    ".flac",
    ".opus",
}
BOOK_EXTENSIONS = {".pdf", ".epub", ".mobi", ".txt", ".docx"}
COVER_EXTENSIONS = (".png", ".jpg", ".jpeg", ".webp")


@router.get("/assets", response_model=LearningAssetListResponse, tags=["Learning"])
def list_learning_assets(kind: Literal["videos", "books", "audios"] = Query(default="videos")) -> LearningAssetListResponse:
    settings = get_settings()
    base_dir = settings.learning_assets_dir / kind
    image_dir = settings.learning_assets_dir / "images"
    if not base_dir.exists():
        if kind not in {"videos", "audios"}:
            return LearningAssetListResponse(kind=kind, items=[])
    extensions = (
        BOOK_EXTENSIONS
        if kind == "books"
        else AUDIO_EXTENSIONS
        if kind == "audios"
        else (VIDEO_EXTENSIONS | AUDIO_EXTENSIONS)
    )
    source_dirs = (
        [settings.learning_assets_dir / "videos", settings.learning_assets_dir / "audios"]
        if kind == "videos"
        else [settings.learning_assets_dir / "audios", settings.learning_assets_dir / "videos"]
        if kind == "audios"
        else [settings.learning_assets_dir / "books"]
    )
    items: list[LearningAssetItemResponse] = []

    for directory in source_dirs:
        if not directory.exists():
            continue
        for path in sorted(directory.rglob("*"), key=lambda item: str(item.relative_to(directory)).lower()):
            if not path.is_file() or path.name.startswith("."):
                continue
            if path.suffix.lower() not in extensions:
                continue
            relative_path = path.relative_to(settings.learning_assets_dir)
            asset_id = _slugify(str(relative_path.with_suffix("")))
            mime_type, _ = mimetypes.guess_type(path.name)
            cover_url = _find_cover_url(image_dir=image_dir, stem=path.stem)
            items.append(
                LearningAssetItemResponse(
                    asset_id=asset_id,
                    kind=kind,
                    file_name=path.name,
                    title=_title_from_stem(path.stem),
                    url=f"/learning-assets/{_quote_path(relative_path)}",
                    mime_type=mime_type,
                    size_bytes=path.stat().st_size,
                    cover_url=cover_url,
                )
            )
    return LearningAssetListResponse(kind=kind, items=items)


@router.get("/home", response_model=LearningHomeResponse, tags=["Learning"])
def get_learning_home(
    principal: AuthPrincipal = Depends(resolve_surface_principal),
) -> LearningHomeResponse:
    user_id = principal.account_id
    catalog = _catalog()
    try:
        repo = _repo()
        service = GetLearningHome(reader=repo, catalog=catalog, progress=repo)
        return service.execute(user_id=user_id)
    except KeyError:
        pass
    except ValueError as exc:
        if str(exc) != "Learning home state not found.":
            raise HTTPException(status_code=404, detail=str(exc)) from exc
    try:
        SeedLearningHome(writer=_repo(), catalog=catalog).execute(
            user_id=user_id,
            persona_segment="starter",
            primary_route="learn",
        )
        repo = _repo()
        return GetLearningHome(reader=repo, catalog=catalog, progress=repo).execute(user_id=user_id)
    except Exception as seed_exc:
        raise HTTPException(status_code=404, detail=str(seed_exc)) from seed_exc


@router.get("/lessons/{lesson_id}", response_model=LearningLessonResponse, tags=["Learning"])
def get_learning_lesson(
    lesson_id: str,
    principal: AuthPrincipal = Depends(resolve_surface_principal),
) -> LearningLessonResponse:
    try:
        return GetLearningLesson(catalog=_catalog(), progress=_repo()).execute(
            user_id=principal.account_id,
            lesson_id=lesson_id,
        )
    except KeyError as exc:
        raise HTTPException(status_code=404, detail="Lesson not found.") from exc


@router.get("/lessons/{lesson_id}/video-agent", response_model=VideoAgentStatusResponse, tags=["Learning"])
def get_video_agent_status(
    lesson_id: str,
    source_url: str | None = Query(default=None, max_length=2_048),
    principal: AuthPrincipal = Depends(resolve_surface_principal),
) -> VideoAgentStatusResponse:
    """Return transcript/quiz preparation status without triggering a network fetch."""
    _ = principal
    try:
        return _video_agent().status(lesson_id, source_url=source_url)
    except KeyError as exc:
        raise HTTPException(status_code=404, detail="Lesson not found.") from exc
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@router.post("/lessons/{lesson_id}/video-agent/prepare", response_model=VideoAgentPrepareResponse, tags=["Learning"])
def prepare_video_agent(
    lesson_id: str,
    req: VideoAgentPrepareRequest,
    principal: AuthPrincipal = Depends(resolve_surface_principal),
) -> VideoAgentPrepareResponse:
    """Fetch/normalize an authorized transcript and generate a cached quiz bank."""
    _ = principal
    try:
        return _video_agent().prepare(
            lesson_id,
            source_url=str(req.source_url) if req.source_url else None,
            transcript_text=req.transcript_text,
            language=req.language,
            force_refresh=req.force_refresh,
        )
    except KeyError as exc:
        raise HTTPException(status_code=404, detail="Lesson not found.") from exc
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@router.get("/lessons/{lesson_id}/video-agent/checkpoint", response_model=VideoAgentCheckpointResponse, tags=["Learning"])
def create_video_agent_checkpoint(
    lesson_id: str,
    source_url: str | None = Query(default=None, max_length=2_048),
    current_time_seconds: float = Query(default=0, ge=0, le=86_400),
    principal: AuthPrincipal = Depends(resolve_surface_principal),
) -> VideoAgentCheckpointResponse:
    try:
        return _video_agent().create_checkpoint(
            principal.account_id,
            lesson_id,
            source_url=source_url,
            current_time_seconds=current_time_seconds,
        )
    except KeyError as exc:
        raise HTTPException(status_code=404, detail="Lesson not found.") from exc
    except PermissionError as exc:
        raise HTTPException(status_code=403, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@router.post("/lessons/{lesson_id}/video-agent/checkpoint/grade", response_model=VideoAgentGradeResponse, tags=["Learning"])
def grade_video_agent_checkpoint(
    lesson_id: str,
    req: VideoAgentGradeRequest,
    principal: AuthPrincipal = Depends(resolve_surface_principal),
) -> VideoAgentGradeResponse:
    try:
        result = _video_agent().grade(principal.account_id, req.checkpoint_id, req.response)
        if result.lesson_id != lesson_id:
            raise HTTPException(status_code=400, detail="Checkpoint không thuộc bài học này.")
        return result
    except PermissionError as exc:
        raise HTTPException(status_code=403, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@router.post("/lessons/{lesson_id}/video-agent/ask", response_model=VideoAgentAskResponse, tags=["Learning"])
def ask_video_agent(
    lesson_id: str,
    req: VideoAgentAskRequest,
    principal: AuthPrincipal = Depends(resolve_surface_principal),
) -> VideoAgentAskResponse:
    try:
        return _video_agent().ask(
            lesson_id,
            question=req.question,
            source_url=str(req.source_url) if req.source_url else None,
            current_time_seconds=req.current_time_seconds,
            window_seconds=req.window_seconds,
            language=req.language,
        )
    except KeyError as exc:
        raise HTTPException(status_code=404, detail="Lesson not found.") from exc
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@router.post("/lessons/{lesson_id}/quiz", response_model=LearningQuizSubmitResponse, tags=["Learning"])
def submit_learning_quiz(
    lesson_id: str,
    req: LearningQuizSubmitRequest,
    principal: AuthPrincipal = Depends(resolve_surface_principal),
) -> LearningQuizSubmitResponse:
    if not principal.is_anonymous:
        user_id = principal.account_id
    elif req.session_id:
        user_id = validate_guest_session_id(req.session_id)
    else:
        user_id = principal.account_id
    try:
        return SubmitLearningQuiz(
            catalog=_catalog(),
            progress=_repo(),
            home_reader=_repo(),
            home_writer=_repo(),
        ).execute(user_id=user_id, lesson_id=lesson_id, answers=req.answers)
    except KeyError as exc:
        raise HTTPException(status_code=404, detail="Lesson not found.") from exc
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@router.post("/lessons/{lesson_id}/complete", response_model=LearningLessonResponse, tags=["Learning"])
def complete_learning_lesson(
    lesson_id: str,
    principal: AuthPrincipal = Depends(resolve_surface_principal),
) -> LearningLessonResponse:
    try:
        return CompleteLearningLesson(
            catalog=_catalog(),
            progress=_repo(),
            home_reader=_repo(),
            home_writer=_repo(),
        ).execute(user_id=principal.account_id, lesson_id=lesson_id)
    except KeyError as exc:
        raise HTTPException(status_code=404, detail="Lesson not found.") from exc
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@router.get("/progress", tags=["Learning"])
def course_progress(principal: AuthPrincipal = Depends(resolve_principal)) -> dict:
    return {"completed": _repo().completed_lessons(principal.account_id)}


@router.put("/progress/{lesson_id}", tags=["Learning"])
def mark_course_lesson_read(lesson_id: str, principal: AuthPrincipal = Depends(resolve_principal)) -> dict:
    try:
        lesson = _catalog().get_lesson(lesson_id=lesson_id)
    except KeyError as exc:
        raise HTTPException(status_code=404, detail="Không tìm thấy bài học.") from exc
    _repo().mark_read(principal.account_id, lesson.lesson_id)
    return {"lesson_id": lesson.lesson_id}


@router.get("/checkpoint", response_model=GetQuizItemOutput, tags=["Learning"])
def get_learning_checkpoint(
    lesson_id: str = Query(..., min_length=1),
    difficulty: str | None = Query(default=None),
    principal: AuthPrincipal = Depends(resolve_surface_principal),
) -> GetQuizItemOutput:
    """Retrieve an active Socratic learning checkpoint for a lesson without leaking answer keys."""
    try:
        service = LearningCheckpointService()
        return service.create_checkpoint(
            account_id=principal.account_id,
            lesson_id=lesson_id,
            difficulty=difficulty,
        )
    except KeyError as exc:
        raise HTTPException(status_code=404, detail="Không tìm thấy bài học.") from exc
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@router.post("/checkpoint/grade", response_model=GradeCheckpointOutput, tags=["Learning"])
def grade_learning_checkpoint(
    req: GradeCheckpointInput,
    principal: AuthPrincipal = Depends(resolve_surface_principal),
) -> GradeCheckpointOutput:
    """Evaluate and grade the learner's response against the rubric, returning score and verified event ID."""
    try:
        service = LearningCheckpointService()
        return service.grade_checkpoint(
            account_id=principal.account_id,
            checkpoint_id=req.checkpoint_id,
            response=req.response,
        )
    except PermissionError as exc:
        raise HTTPException(status_code=403, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@router.post("/checkpoint/complete", response_model=UpdateProgressOutput, tags=["Learning"])
def complete_learning_checkpoint(
    req: UpdateProgressInput,
    principal: AuthPrincipal = Depends(resolve_surface_principal),
) -> UpdateProgressOutput:
    """Confirm and commit checkpoint progress with human-in-the-loop confirmation token and idempotency key."""
    try:
        service = LearningCheckpointService()
        return service.update_progress_confirmed(
            account_id=principal.account_id,
            verified_event_id=req.verified_event_id,
            idempotency_key=req.idempotency_key,
            confirmation_id=req.confirmation_id,
        )
    except PermissionError as exc:
        raise HTTPException(status_code=403, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@router.get("/context", response_model=LearningContextResponse, tags=["Learning"])
def learning_context(trigger: str = Query(..., min_length=3, max_length=100)) -> LearningContextResponse:
    try:
        return GetContextRecommendation(catalog=_catalog()).execute(trigger=trigger)
    except KeyError as exc:
        raise HTTPException(status_code=404, detail="Context lesson not found.") from exc


CatalogKind = Literal["video", "book", "paper", "course"]


@router.get("/catalog", tags=["Learning"])
def learning_catalog(
    kind: CatalogKind = Query(default="video"),
    topic: str | None = Query(default=None, max_length=64),
    tier: str | None = Query(default=None, max_length=48),
    language: str | None = Query(default=None, max_length=8),
    limit: int = Query(default=60, ge=1, le=200),
    offset: Annotated[int, Query(ge=0, le=2147483647, description="Offset for paper catalog pages")] = 0,
) -> dict:
    """Return curated resources from `learning_{videos|books|papers|courses}`.

    The paper catalog includes a bundled reading list and supports offset pagination.
    """
    from risk_dashboard.modules.learning.crawlers.common import open_catalog_db  # type: ignore[import-not-found]

    table = {
        "video": "learning_videos",
        "book": "learning_books",
        "paper": "learning_papers",
        "course": "learning_courses",
    }[kind]

    where: list[str] = ["is_active = 1"]
    params: list[object] = []
    if topic:
        where.append(f"EXISTS (SELECT 1 FROM learning_resource_topics rt "
                     f"WHERE rt.resource_kind = ? AND rt.resource_id = {table}.{kind}_id "
                     f"AND rt.topic_id = ?)")
        params.extend([kind, topic])
    if tier:
        where.append("tier = ?")
        params.append(tier)
    if language:
        where.append("language = ?")
        params.append(language)

    sort = "published_at" if kind == "paper" else "fetched_at"
    query = (
        f"SELECT * FROM {table} WHERE {' AND '.join(where)} "
        f"ORDER BY {sort} DESC NULLS LAST LIMIT ?"
    )
    params.append(limit)

    import sqlite3 as _sqlite3
    try:
        conn = open_catalog_db()
    except _sqlite3.DatabaseError:
        if kind == "paper":
            raise HTTPException(503, "Paper catalog unavailable")
        return {"kind": kind, "items": [], "count": 0, "warning": "catalog_db_unavailable"}
    try:
        if kind == "paper":
            from risk_dashboard.modules.learning.application.paper_catalog import list_catalog_papers

            return list_catalog_papers(conn, topic=topic, tier=tier, language=language,
                                       limit=limit, offset=offset)
        rows = [dict(row) for row in conn.execute(query, params).fetchall()]
        if kind == "course" and len(rows) < limit:
            from risk_dashboard.modules.learning.crawlers.sources.open_courses_data import OPEN_COURSES
            from risk_dashboard.modules.learning.crawlers.topics import tier_for_topic

            known = {item[0] for item in conn.execute("SELECT course_id FROM learning_courses")}
            for item in OPEN_COURSES:
                course_id = "course_" + item["code"]
                item_tier = tier_for_topic(item["topics"][0])
                if course_id in known or (topic and topic not in item["topics"]):
                    continue
                if (language and item.get("language") != language) or (tier and tier != item_tier):
                    continue
                rows.append(dict(item, course_id=course_id, external_id=item["code"],
                                 tier=item_tier, source="northstar_curriculum"))
                if len(rows) >= limit:
                    break
    except _sqlite3.DatabaseError:
        if kind == "paper":
            raise HTTPException(503, "Paper catalog unavailable")
        rows = []
    finally:
        conn.close()

    import json as _json
    for row in rows:
        # Older catalog DBs referenced a full edition never packaged with this app.
        missing_edition = "/learning-assets/books/the-intelligent-investor.pdf"
        if kind == "book" and row.get("url") == missing_edition and not (
            get_settings().learning_assets_dir / "books" / "the-intelligent-investor.pdf"
        ).is_file():
            row.update(url="https://books.apple.com/us/book/the-intelligent-investor-rev-ed/id363689140", download_url=None,
                       content_role="reference")
        if isinstance(row.get("topics_json"), str):
            try:
                row["topics"] = _json.loads(row.pop("topics_json"))
            except _json.JSONDecodeError:
                row["topics"] = []
        if "authors_json" in row and isinstance(row["authors_json"], str):
            try:
                row["authors"] = _json.loads(row.pop("authors_json"))
            except _json.JSONDecodeError:
                row["authors"] = []
    return {"kind": kind, "items": rows, "count": len(rows)}


class _PaperDiscoverRequest(BaseModel):
    query: str = Field(..., min_length=2, max_length=200)
    limit: int = Field(default=5, ge=1, le=10)


@router.post("/catalog/papers/discover", tags=["Learning"])
def discover_learning_papers(body: _PaperDiscoverRequest) -> dict:
    """On-demand discovery & persistence of related finance research papers."""
    from risk_dashboard.modules.learning.application.paper_discovery import discover_and_store_papers

    return discover_and_store_papers(body.query, limit=body.limit)


@router.get("/catalog/topics", tags=["Learning"])
def learning_catalog_topics() -> dict:
    """List topic taxonomy + counts per topic."""
    from risk_dashboard.modules.learning.crawlers.common import open_catalog_db  # type: ignore[import-not-found]

    import sqlite3 as _sqlite3
    try:
        conn = open_catalog_db()
    except _sqlite3.DatabaseError:
        return {"topics": [], "warning": "catalog_db_unavailable"}
    try:
        topics = [dict(r) for r in conn.execute(
            "SELECT topic_id, label_vi, label_en, tier, description, sort_order "
            "FROM learning_topics ORDER BY sort_order"
        ).fetchall()]
        counts = {row["topic_id"]: row["n"] for row in conn.execute(
            "SELECT topic_id, COUNT(*) as n FROM learning_resource_topics GROUP BY topic_id"
        ).fetchall()}
    except _sqlite3.DatabaseError:
        topics, counts = [], {}
    finally:
        conn.close()
    for topic in topics:
        topic["resource_count"] = counts.get(topic["topic_id"], 0)
    return {"topics": topics}


def _title_from_stem(stem: str) -> str:
    parts = [part for part in stem.replace("_", " ").replace("-", " ").split(" ") if part]
    if not parts:
        return "Untitled asset"
    return " ".join(part.capitalize() for part in parts)


def _slugify(text: str) -> str:
    normalized = "".join(char.lower() if char.isalnum() else "-" for char in text)
    return "-".join(part for part in normalized.split("-") if part)


def _quote_path(path: Path) -> str:
    return "/".join(quote(part) for part in path.parts)


def _find_cover_url(*, image_dir: Path, stem: str) -> str | None:
    if not image_dir.exists():
        return None
    target_slug = _slugify(stem)
    for extension in COVER_EXTENSIONS:
        candidate = image_dir / f"{stem}{extension}"
        if candidate.exists() and candidate.is_file():
            return f"/learning-assets/images/{quote(candidate.name)}"
    for path in image_dir.glob("*"):
        if not path.is_file():
            continue
        if path.suffix.lower() not in COVER_EXTENSIONS:
            continue
        if _slugify(path.stem) == target_slug:
            return f"/learning-assets/images/{quote(path.name)}"
    return None


from risk_dashboard.modules.learning.api.reader_proxy import router as _reader_proxy_router

router.include_router(_reader_proxy_router)

from risk_dashboard.modules.learning.api.personal_library import router as _personal_library_router

router.include_router(_personal_library_router)

from risk_dashboard.modules.learning.api.research import router as _research_router

router.include_router(_research_router)

from risk_dashboard.modules.learning.api.research_keys import router as _research_keys_router

router.include_router(_research_keys_router)
