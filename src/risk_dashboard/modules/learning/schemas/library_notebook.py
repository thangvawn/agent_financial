"""Pydantic schemas for NotebookLM bridge, PDF page search, and page AI assist."""

from __future__ import annotations

from typing import Literal
from urllib.parse import urlparse

from pydantic import BaseModel, ConfigDict, Field, field_validator

BookAssistMode = Literal["summary", "qa", "flashcards"]


class NotebookLmPatch(BaseModel):
    """Payload to bind or clear a Google NotebookLM notebook URL on a library item."""

    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    notebooklm_url: str = Field(default="", max_length=512)

    @field_validator("notebooklm_url")
    @classmethod
    def validate_notebooklm_url(cls, value: str) -> str:
        """Allow empty string to clear link or HTTPS NotebookLM / web URLs."""
        cleaned = (value or "").strip()
        if not cleaned:
            return ""
        parsed = urlparse(cleaned)
        if parsed.scheme != "https" or not parsed.netloc or parsed.username or parsed.password:
            raise ValueError("Liên kết NotebookLM phải dùng giao thức https:// hợp lệ.")
        host = (parsed.hostname or "").lower()
        allowed_hosts = ("notebooklm.google.com", "notebooklm.google", "docs.google.com")
        if host not in allowed_hosts and not host.endswith(".google.com"):
            raise ValueError("Chỉ hỗ trợ liên kết từ notebooklm.google.com hoặc Google.")
        return cleaned


class BookAssistRequest(BaseModel):
    """Request for low-cost windowed AI analysis around the active PDF page."""

    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    mode: BookAssistMode = "summary"
    page: int = Field(default=1, ge=1, le=10000)
    question: str = Field(default="", max_length=500)
    span: int = Field(default=5, ge=1, le=7)
