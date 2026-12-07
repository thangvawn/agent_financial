"""Tests for Learn Hub curriculum, books, papers, and video grounding."""
from __future__ import annotations

import pytest

from risk_dashboard.modules.agentic_core.application.learn_grounding import build_learn_evidence
from risk_dashboard.modules.agentic_core.application.specialist_context import LearnContext
from risk_dashboard.platform.database import (
    clear_db_path_cache,
    clear_migration_cache,
    open_app_state_db,
)


@pytest.fixture(autouse=True)
def _isolated_db(tmp_path, monkeypatch):
    db_path = str(tmp_path / "learn_grounding.db")
    monkeypatch.setenv("RISK_DASHBOARD_DB_PATH", db_path)
    monkeypatch.setenv("RISK_DASHBOARD_APP_STATE_DB", db_path)
    monkeypatch.setenv("RISK_DASHBOARD_SQLITE", db_path)
    clear_db_path_cache()
    clear_migration_cache()
    yield
    clear_db_path_cache()
    clear_migration_cache()


def test_build_learn_evidence_loads_courses_books_and_matches_query() -> None:
    with open_app_state_db() as conn:
        conn.execute(
            """
            INSERT INTO learning_courses (
              course_id, source, external_id, title, provider,
              description, url, fetched_at, is_active
            ) VALUES (
              'course-bctc-1', 'open_courses', 'bctc-1',
              'Đọc hiểu & Bóc tách Báo cáo Tài chính Thực chiến',
              'FTU', 'Hướng dẫn đọc BCTC và dòng tiền cho sinh viên.',
              'https://example.test/course-bctc', '2026-12-01T00:00:00Z', 1
            )
            """
        )
        conn.execute(
            """
            INSERT INTO learning_books (
              book_id, source, external_id, title, author, description, url, fetched_at, is_active
            ) VALUES (
              'book-1', 'gutenberg', '27698',
              'Principles of Political Economy', 'Roscher, Wilhelm',
              'Kinh tế học và phân tích tài chính cơ bản.',
              'https://example.test/book-1', '2026-12-01T00:00:00Z', 1
            )
            """
        )
        conn.execute(
            """
            INSERT INTO learning_papers (
              paper_id, source, external_id, title, abstract, url, fetched_at, is_active
            ) VALUES (
              'paper-dcf', 'arxiv', '2605.111',
              'Discounted Cash Flow Valuation and WACC',
              'Empirical DCF sensitivity on emerging equities.',
              'https://example.test/paper-dcf', '2026-12-01T00:00:00Z', 1
            )
            """
        )
        conn.execute(
            """
            INSERT INTO learning_videos (
              video_id, source, external_id, title, channel, description, url, fetched_at, is_active
            ) VALUES (
              'vid-1', 'youtube', 'yt1',
              'Phân tích BCTC & DCF cơ bản', 'Northstar Lab',
              'Ví dụ thực tế cổ phiếu FPT.',
              'https://example.test/vid-1', '2026-12-01T00:00:00Z', 1
            )
            """
        )

    subject, ev, cits = build_learn_evidence(
        LearnContext(),
        owner="alice",
        prompt="Sinh viên muốn học đọc BCTC và định giá DCF thì xem tài liệu nào?",
    )
    assert subject == "Học viện Northstar"
    assert any("Báo cáo Tài chính" in c["title"] for c in ev["curated_courses"])
    assert any(b["title"] == "Principles of Political Economy" for b in ev["books"])
    assert any(p["paper_id"] == "paper-dcf" for p in ev["matched_papers"])
    assert any(v["video_id"] == "vid-1" for v in ev["matched_videos"])
    assert ev["total_courses"] == 1 and ev["total_books"] == 1
    assert ev["total_papers"] == 1 and ev["total_videos"] == 1
    assert "core_courses" in ev and "lessons" in ev and ev["total_lessons"] >= 0
    assert cits and all(c["url"].startswith("https://") for c in cits)

    ten_courses = [{"title": f"Khóa {i}", "difficulty": "Cơ bản"} for i in range(10)]
    _, ev2, _ = build_learn_evidence(
        LearnContext(courses=ten_courses), owner="alice", prompt="hiện tại có bao nhiêu khoá học"
    )
    assert ev2["total_courses"] == 10
    assert len(ev2["courses"]) == 10
    assert "courses" not in ev2["view"]
    assert "core_courses" not in ev2

    _, _, greeting_cits = build_learn_evidence(
        LearnContext(courses=ten_courses), owner="alice", prompt="hi chào bạn"
    )
    assert greeting_cits == []
