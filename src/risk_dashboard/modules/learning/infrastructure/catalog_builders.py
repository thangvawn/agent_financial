"""Concise dataclass builders for Vietnamese learning catalog modules."""

from __future__ import annotations

from risk_dashboard.modules.learning.domain.entities import (
    LearningGlossaryTerm,
    LearningLesson,
    LearningQuizQuestion,
)


def make_lesson(
    lesson_id: str,
    title: str,
    summary: str,
    tier: str,
    content_type: str,
    minutes: int,
    body: list[str],
    term: tuple[str, str],
    quiz: tuple[str, list[str], str, str],
    next_id: str | None = None,
) -> LearningLesson:
    """Construct a LearningLesson with one glossary term and one checkpoint quiz."""
    prompt, options, correct, explanation = quiz
    return LearningLesson(
        lesson_id=lesson_id,
        title=title,
        summary=summary,
        tier=tier,
        content_type=content_type,
        estimated_minutes=minutes,
        body=body,
        glossary=[LearningGlossaryTerm(term=term[0], definition=term[1])],
        quiz_questions=[
            LearningQuizQuestion(
                question_id="q1",
                prompt=prompt,
                options=options,
                correct_answer=correct,
                explanation=explanation,
            )
        ],
        next_lesson_id=next_id,
    )
