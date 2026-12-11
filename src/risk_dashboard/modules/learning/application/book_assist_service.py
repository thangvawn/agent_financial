"""Windowed low-cost AI Book Study assistant with SQLite cache and deterministic fallback."""

from __future__ import annotations

import hashlib
import json
import os
import re
from typing import Any

import httpx
from fastapi import HTTPException

from risk_dashboard.modules.learning.infrastructure.library_notebook import (
    LibraryNotebookStore,
    normalize_search_text,
)
from risk_dashboard.modules.learning.schemas.library_notebook import BookAssistRequest

from risk_dashboard.modules.learning.application.model_config import OPENAI_MODEL, OPENAI_URL


def _build_cache_key(
    owner: str, item_id: str, start_page: int, end_page: int, mode: str, question: str, evidence: str
) -> str:
    raw = f"{owner}:{item_id}:{start_page}-{end_page}:{mode}:{normalize_search_text(question)}:{evidence}"
    return hashlib.sha256(raw.encode("utf-8")).hexdigest()


def _format_note_markdown(
    title: str, start_p: int, end_p: int, answer: str, bullets: list[str], key_terms: list[str]
) -> str:
    lines = [f"### {title} (Trang {start_p}-{end_p})", "", answer.strip()]
    if bullets:
        lines.append("")
        lines.extend(f"- {b.strip()}" for b in bullets if b.strip())
    if key_terms:
        lines.append("")
        lines.append("Khái niệm chính: " + ", ".join(t.strip() for t in key_terms if t.strip()))
    return "\n".join(lines).strip()


def _extractive_fallback(
    markdown: str, req: BookAssistRequest, start_p: int, end_p: int
) -> dict[str, Any]:
    """Build a crisp deterministic Vietnamese summary without external LLM cost."""
    lines = [
        ln.strip()
        for ln in markdown.splitlines()
        if ln.strip() and not ln.startswith("#") and "Trang không có lớp văn bản" not in ln
    ]
    joined = " ".join(lines)
    sentences = [s.strip() for s in re.split(r"(?<=[.!?])\s+", joined) if len(s.strip()) > 20]
    if req.mode == "qa" and req.question.strip():
        q_tokens = {tok for tok in normalize_search_text(req.question).split() if len(tok) > 2}
        scored = sorted(
            sentences,
            key=lambda s: sum(1 for tok in q_tokens if tok in normalize_search_text(s)),
            reverse=True,
        )
        picks = scored[:4] if scored else sentences[:4]
        answer = picks[0] if picks else f"Chưa tìm thấy đoạn văn bản khớp câu hỏi trong trang {start_p}-{end_p}."
    elif req.mode == "flashcards":
        picks = sentences[:4]
        answer = f"Tạo nhanh {len(picks)} điểm ôn tập cốt lõi từ trang {start_p}-{end_p}."
    else:
        picks = sentences[:5]
        answer = (
            f"Tóm tắt trích xuất trang {start_p}-{end_p}: " + " ".join(picks[:2])
            if picks
            else f"Trang {start_p}-{end_p} chưa có lớp văn bản số (hoặc là tài liệu tham khảo ngoài)."
        )
    bullets = [s[:180] for s in picks[:4]]
    words = re.findall(r"\b[A-ZÀ-Ỹ][A-Za-zÀ-ỹ0-9_-]{2,}\b", joined)
    seen: list[str] = []
    for w in words:
        if w not in seen:
            seen.append(w)
        if len(seen) >= 5:
            break
    return {
        "answer": answer[:650],
        "bullets": bullets,
        "key_terms": seen,
        "provider": "extractive-local",
    }


async def _call_openai_window(
    window_md: str, req: BookAssistRequest, start_p: int, end_p: int
) -> dict[str, Any] | None:
    api_key = os.getenv("OPENAI_API_KEY", "").strip()
    if not api_key:
        return None
    mode_prompt = {
        "summary": f"Tóm tắt súc tích nội dung học thuật trong trang {start_p}-{end_p} bằng tiếng Việt dễ hiểu.",
        "qa": f"Trả lời câu hỏi người đọc dựa trên nội dung trang {start_p}-{end_p}: {req.question}",
        "flashcards": f"Rút ra 3-4 câu hỏi tự kiểm tra (kèm đáp án ngắn gọn) từ trang {start_p}-{end_p}.",
    }[req.mode]
    system = (
        "Bạn là trợ lý nghiên cứu tài liệu theo phong cách NotebookLM. "
        "Chỉ bám sát đoạn trích được cung cấp, KHÔNG bịa số liệu. "
        'Trả về JSON hợp lệ đúng cấu trúc: {"answer": string, "bullets": string[], "key_terms": string[]}.'
    )
    user_msg = f"{mode_prompt}\n\n---\n{window_md[:10000]}"
    try:
        async with httpx.AsyncClient(timeout=18.0) as client:
            resp = await client.post(
                OPENAI_URL,
                headers={"Authorization": f"Bearer {api_key}"},
                json={
                    "model": OPENAI_MODEL,
                    "temperature": 0.2,
                    "response_format": {"type": "json_object"},
                    "messages": [
                        {"role": "system", "content": system},
                        {"role": "user", "content": user_msg},
                    ],
                },
            )
        if resp.status_code != 200:
            return None
        content = resp.json()["choices"][0]["message"]["content"]
        parsed = json.loads(content)
        answer = str(parsed.get("answer") or "").strip()
        bullets = [str(b).strip() for b in (parsed.get("bullets") or []) if str(b).strip()][:6]
        terms = [str(t).strip() for t in (parsed.get("key_terms") or []) if str(t).strip()][:8]
        if not answer:
            return None
        return {
            "answer": answer,
            "bullets": bullets,
            "key_terms": terms,
            "provider": f"openai:{OPENAI_MODEL}",
        }
    except (httpx.HTTPError, KeyError, ValueError, TypeError):
        return None


async def assist_on_page(owner: str, item_id: str, req: BookAssistRequest) -> dict[str, Any]:
    """Return cached or freshly synthesized study insights for a compact PDF page window."""
    store = LibraryNotebookStore()
    window = store.get_window_text(owner, item_id, page=req.page, span=req.span)
    start_p, end_p = int(window["start_page"]), int(window["end_page"])
    title = str(window["item"].get("title") or "Tài liệu")
    evidence = window["evidence"]
    if not evidence:
        raise HTTPException(422, f"Trang {start_p}–{end_p} chưa có lớp văn bản để phân tích.")
    cache_key = _build_cache_key(owner, item_id, start_p, end_p, req.mode, req.question, evidence)
    cached = store.get_cached_ai(cache_key)
    if cached is not None:
        return {
            "item_id": item_id,
            "mode": req.mode,
            "start_page": start_p,
            "end_page": end_p,
            "total_pages": window["total_pages"],
            **cached,
            "cached": True,
            "note_markdown": _format_note_markdown(
                title, start_p, end_p, cached["answer"], cached["bullets"], cached["key_terms"]
            ),
        }

    result = await _call_openai_window(evidence, req, start_p, end_p)
    if result is None:
        result = _extractive_fallback(evidence, req, start_p, end_p)
    store.save_cached_ai(cache_key, owner, item_id, req.page, req.mode, result)
    return {
        "item_id": item_id,
        "mode": req.mode,
        "start_page": start_p,
        "end_page": end_p,
        "total_pages": window["total_pages"],
        **result,
        "cached": False,
        "note_markdown": _format_note_markdown(
            title, start_p, end_p, result["answer"], result["bullets"], result["key_terms"]
        ),
    }
