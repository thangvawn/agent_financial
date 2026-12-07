"""Read-only VN market & index grounding for the Market specialist agent."""
from __future__ import annotations

import re
from typing import Any

from risk_dashboard.modules.data_hub.application.global_market_feed import (
    GlobalMarketFeedProducer,
)
from risk_dashboard.modules.data_hub.application.vn_market_feed import (
    VnMarketFeedProducer,
)

_VN_INDEX_SYMBOLS = {"VNINDEX", "VN30", "HNXINDEX", "HNX30", "UPCOMINDEX"}
_TICKER_RE = re.compile(r"\b[A-Z0-9]{2,8}\b")


def _compact_quote(row: dict[str, Any]) -> dict[str, Any]:
    return {
        "symbol": row.get("symbol"),
        "name": row.get("name"),
        "exchange": row.get("exchange"),
        "price": row.get("price"),
        "change": row.get("change"),
        "change_pct": row.get("change_pct"),
        "volume": row.get("volume"),
        "market_cap": row.get("market_cap"),
    }


def _extract_vn_indices() -> list[dict[str, Any]]:
    try:
        feed = GlobalMarketFeedProducer().snapshot(read_only=True)
    except Exception:
        return []
    indices = feed.get("groups", {}).get("indices") or []
    return [
        {
            "symbol": row.get("symbol"),
            "name": row.get("name"),
            "price": row.get("price"),
            "change": row.get("change"),
            "change_pct": row.get("change_pct"),
            "updated_at": row.get("updated_at") or feed.get("as_of"),
        }
        for row in indices
        if str(row.get("symbol") or "").upper() in _VN_INDEX_SYMBOLS
    ]


def build_vn_market_snapshot_evidence(
    *, prompt: str = "", symbol: str = ""
) -> dict[str, Any]:
    """Assemble grounded VN index, breadth, and matched equity quotes without live provider I/O."""
    vn_indices = _extract_vn_indices()
    try:
        vn_payload = VnMarketFeedProducer().snapshot(read_only=True)
    except Exception:
        vn_payload = {}

    items = vn_payload.get("items") or []
    by_symbol = {
        str(row.get("symbol") or "").upper(): row
        for row in items
        if row.get("symbol")
    }
    advancers = sum(1 for r in items if isinstance(r.get("change_pct"), (int, float)) and r["change_pct"] > 0)
    decliners = sum(1 for r in items if isinstance(r.get("change_pct"), (int, float)) and r["change_pct"] < 0)
    unchanged = sum(
        1 for r in items
        if r.get("price") is not None and r.get("change_pct") == 0
    )

    candidates = []
    if symbol:
        candidates.append(symbol.strip().upper())
    if prompt:
        candidates.extend(_TICKER_RE.findall(prompt.upper()))

    mentioned_tickers: list[dict[str, Any]] = []
    seen: set[str] = set()
    for token in candidates:
        if token in seen or token in _VN_INDEX_SYMBOLS:
            continue
        row = by_symbol.get(token)
        if row is not None:
            seen.add(token)
            mentioned_tickers.append(_compact_quote(row))
        if len(mentioned_tickers) >= 10:
            break

    top_leaders: list[dict[str, Any]] = []
    if not mentioned_tickers and items:
        ranked = sorted(
            items,
            key=lambda r: float(r.get("market_cap") or 0.0),
            reverse=True,
        )
        top_leaders = [_compact_quote(row) for row in ranked[:6]]

    return {
        "as_of": vn_payload.get("last_success_at") or vn_payload.get("as_of"),
        "freshness": vn_payload.get("freshness"),
        "vn_indices": vn_indices,
        "market_breadth": {
            "total_items": len(items),
            "advancers": advancers,
            "unchanged": unchanged,
            "decliners": decliners,
        },
        "mentioned_tickers": mentioned_tickers,
        "top_leaders": top_leaders,
    }
