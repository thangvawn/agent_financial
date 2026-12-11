"""OpenAlex and arXiv query normalization & fetch parsers."""
from __future__ import annotations

import json
import re
import unicodedata
import xml.etree.ElementTree as ET
from collections.abc import Callable

import httpx

from risk_dashboard.modules.learning.crawlers.common import ResourceRow, stable_id
from risk_dashboard.modules.learning.crawlers.paper_store import translation_source

_FINANCE_HINTS = ("financ", "stock", "bond", "market", "risk", "portfolio", "valuation", "option")
_TERM_MAP: tuple[tuple[str, str, str], ...] = (
    ("bao cao tai chinh", "financial statement analysis", "financial_statements"),
    ("bctc", "financial statement analysis", "financial_statements"),
    ("dinh gia", "corporate valuation DCF", "valuation"),
    ("dcf", "discounted cash flow valuation", "valuation"),
    ("tai chinh hanh vi", "behavioral finance", "behavioral_finance"),
    ("tam ly", "behavioral finance investor psychology", "behavioral_finance"),
    ("trai phieu", "bond yield curve fixed income", "bonds"),
    ("lai suat", "interest rate bond market", "bonds"),
    ("phai sinh", "derivatives options pricing", "derivatives"),
    ("quyen chon", "options pricing derivatives hedging", "derivatives"),
    ("danh muc", "portfolio optimization markowitz", "portfolio_theory"),
    ("markowitz", "portfolio optimization markowitz", "portfolio_theory"),
    ("rui ro", "financial risk management", "risk_management"),
    ("vi mo", "macroeconomics monetary policy", "macroeconomics"),
    ("lam phat", "inflation monetary policy", "macroeconomics"),
    ("chung khoan viet nam", "Vietnam stock market", "vietnam_market"),
    ("vn-index", "Vietnam stock market", "vietnam_market"),
    ("vn30", "Vietnam stock market", "vietnam_market"),
    ("fintech", "fintech blockchain finance", "quantitative_finance"),
    ("blockchain", "blockchain financial technology", "quantitative_finance"),
    ("phan tich ky thuat", "technical analysis trading", "technical_analysis"),
)
_ATOM_NS = {"a": "http://www.w3.org/2005/Atom"}


def fold_text(text: str) -> str:
    decomposed = unicodedata.normalize("NFD", text.casefold().replace("đ", "d"))
    return "".join(c for c in decomposed if not unicodedata.combining(c))


def normalize_paper_query(raw: str) -> tuple[str, list[str]]:
    folded = " ".join(re.findall(r"[a-z0-9\-]+", fold_text(raw)))
    en_parts: list[str] = []
    topics: list[str] = []
    for vi_key, en_phrase, topic_id in _TERM_MAP:
        if vi_key in folded:
            if en_phrase not in en_parts:
                en_parts.append(en_phrase)
            if topic_id not in topics:
                topics.append(topic_id)
    en_query = " ".join(en_parts) if en_parts else folded
    if not any(h in en_query for h in _FINANCE_HINTS):
        en_query = f"{en_query} finance".strip()
    return en_query, topics or ["quantitative_finance"]


def rebuild_abstract(inv: dict[str, list[int]] | None) -> str:
    if not isinstance(inv, dict) or not inv:
        return ""
    words: dict[int, str] = {}
    for token, positions in inv.items():
        if isinstance(positions, list):
            for pos in positions:
                if isinstance(pos, int):
                    words[pos] = token
    return " ".join(words[idx] for idx in sorted(words))[:4000]


def default_http_fetch(url: str, timeout: int) -> str:
    resp = httpx.get(
        url, timeout=timeout, follow_redirects=True,
        headers={"User-Agent": "NorthstarLearnHub/1.0 (educational research)"},
    )
    resp.raise_for_status()
    return resp.text


def fetch_openalex(
    en_query: str, topics: list[str], limit: int, timeout: int, fetch: Callable[[str, int], str]
) -> list[ResourceRow]:
    from urllib.parse import urlencode

    params = urlencode({
        "search": en_query, "filter": "type:article|preprint",
        "sort": "relevance_score:desc", "per-page": limit, "mailto": "northstar-learn@example.com",
    })
    payload = json.loads(fetch(f"https://api.openalex.org/works?{params}", timeout))
    rows: list[ResourceRow] = []
    for work in payload.get("results") or []:
        wid = str(work.get("id") or "").rsplit("/", 1)[-1].strip()
        title = " ".join(str(work.get("title") or "").split())
        if not wid or not title:
            continue
        authors = [
            str(a.get("author", {}).get("display_name") or "").strip()
            for a in (work.get("authorships") or [])[:6]
        ]
        authors = [a for a in authors if a]
        loc = work.get("primary_location") or {}
        oa_loc = work.get("best_oa_location") or {}
        oa = work.get("open_access") or {}
        pdf_url = oa_loc.get("pdf_url") or oa.get("oa_url")
        url = loc.get("landing_page_url") or work.get("doi") or str(work.get("id"))
        rows.append(ResourceRow(
            kind="paper", resource_id=stable_id("paper", "openalex", wid),
            source="openalex", external_id=wid, title=title, url=str(url), topics=topics,
            fields={
                "authors_json": json.dumps(authors, ensure_ascii=False),
                "abstract": rebuild_abstract(work.get("abstract_inverted_index")),
                "pdf_url": pdf_url, "category": "openalex", "doi": work.get("doi"),
                "published_at": work.get("publication_date"),
                "citation_count": work.get("cited_by_count"),
            },
        ))
    return rows


def fetch_arxiv(
    en_query: str, topics: list[str], limit: int, timeout: int, fetch: Callable[[str, int], str]
) -> list[ResourceRow]:
    from urllib.parse import urlencode

    params = urlencode({
        "search_query": f"cat:q-fin.* AND all:{en_query}",
        "start": 0, "max_results": limit, "sortBy": "relevance",
    })
    root = ET.fromstring(fetch(f"https://export.arxiv.org/api/query?{params}", timeout))
    rows: list[ResourceRow] = []
    for entry in root.findall("a:entry", _ATOM_NS):
        publisher_id = translation_source("arxiv", entry.findtext("a:id", "", _ATOM_NS), None)
        ext_id = re.sub(r"v\d+$", "", publisher_id or "")
        title = " ".join(entry.findtext("a:title", "", _ATOM_NS).split())
        if not ext_id or not title:
            continue
        abstract = " ".join(entry.findtext("a:summary", "", _ATOM_NS).split())
        raw_authors = [
            a.findtext("a:name", "", _ATOM_NS).strip() for a in entry.findall("a:author", _ATOM_NS)
        ]
        authors = [a for a in raw_authors if a][:6]
        pdf_url = next((
            lk.attrib.get("href") for lk in entry.findall("a:link", _ATOM_NS)
            if lk.attrib.get("title") == "pdf" and lk.attrib.get("href")
        ), None)
        rows.append(ResourceRow(
            kind="paper", resource_id=stable_id("paper", "arxiv", ext_id),
            source="arxiv", external_id=ext_id, title=title,
            url=f"https://arxiv.org/abs/{ext_id}", topics=topics,
            fields={
                "authors_json": json.dumps(authors, ensure_ascii=False),
                "abstract": abstract[:4000], "pdf_url": pdf_url, "category": "q-fin",
                "publisher_id": publisher_id,
                "published_at": entry.findtext("a:published", None, _ATOM_NS),
            },
        ))
    return rows
