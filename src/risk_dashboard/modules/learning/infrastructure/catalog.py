"""Learning catalog barrel combining foundation lessons, masterclasses, and aliases."""

from __future__ import annotations

from risk_dashboard.modules.learning.domain.entities import LearningLesson
from risk_dashboard.modules.learning.infrastructure.catalog_foundations import FOUNDATION_LESSONS
from risk_dashboard.modules.learning.infrastructure.catalog_masterclasses import (
    COURSE_LESSON_ALIASES,
    MASTERCLASS_LESSONS,
)
from risk_dashboard.modules.learning.infrastructure.catalog_paths import (
    CONTEXT_TRIGGER_TO_LESSON,
    COURSES,
    PATHS,
)

LESSONS: dict[str, LearningLesson] = {
    **FOUNDATION_LESSONS,
    **MASTERCLASS_LESSONS,
}

__all__ = [
    "CONTEXT_TRIGGER_TO_LESSON",
    "COURSE_LESSON_ALIASES",
    "COURSES",
    "FOUNDATION_LESSONS",
    "LESSONS",
    "MASTERCLASS_LESSONS",
    "PATHS",
]
