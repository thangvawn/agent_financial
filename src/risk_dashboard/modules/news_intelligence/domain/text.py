"""Shared text helpers for deterministic News classification.

News headlines arrive from a mix of English and Vietnamese feeds.  Keeping
normalisation and keyword matching in one place prevents each classifier from
making subtly different substring decisions (for example treating ``war`` as
present in ``hardware``).
"""

from __future__ import annotations

import re
import unicodedata
from collections.abc import Iterable

_TOKEN_RE = re.compile(r"[^\W_]+", re.UNICODE)


def normalize_text(value: str) -> str:
    """Return case-folded, accent-insensitive text with stable whitespace."""

    text = unicodedata.normalize("NFKD", value or "")
    # Vietnamese đ/Đ are not decomposed by NFKD.
    text = text.replace("đ", "d").replace("Đ", "D")
    text = "".join(char for char in text if not unicodedata.combining(char))
    return " ".join(text.casefold().split())


def tokens(value: str) -> set[str]:
    """Extract unicode word tokens after normalisation."""

    return set(_TOKEN_RE.findall(normalize_text(value)))


def contains_keyword(value: str, keyword: str) -> bool:
    """Match a whole word or phrase, without substring false positives."""

    pattern = keyword_body_pattern(keyword)
    text = unicodedata.normalize("NFC", value or "").casefold()
    return bool(pattern and re.search(rf"(?<!\w){pattern}(?!\w)", text))


def keyword_body_pattern(keyword: str) -> str:
    """Match meaningful words while allowing punctuation inside compound names."""
    parts = _TOKEN_RE.findall(unicodedata.normalize("NFC", keyword or "").casefold())
    if not parts:
        return ""
    return r"[\W_]+".join(re.escape(part) for part in parts)


def count_keywords(value: str, keywords: Iterable[str]) -> int:
    """Count distinct keyword groups present in ``value``."""

    return sum(1 for keyword in keywords if contains_keyword(value, keyword))


def matching_keywords(value: str, keywords: Iterable[str]) -> list[str]:
    """Return matching keywords in caller-provided order."""

    return [keyword for keyword in keywords if contains_keyword(value, keyword)]
