"""EMA observations on the supplied chart window, using Quanta's first-close seed."""

from __future__ import annotations

import re
from itertools import combinations
from math import isfinite
from typing import Any

# Bound the evidence sent to the model even for a long list in a short prompt.
_MAX_PERIODS = 6
_EMA_NAME = re.compile(r"\bema(?=\b|\d)", re.IGNORECASE)
_PERIOD = r"\d{1,6}(?!\w|\.\d)"
_PERIOD_LIST = re.compile(
    rf"\bema\s*\(?\s*({_PERIOD}(?:\s*(?:/|,|&|\bvà\b|\band\b)\s*{_PERIOD})*)",
    re.IGNORECASE,
)


def has_valid_close(bar: dict[str, Any]) -> bool:
    try:
        return isfinite(float(bar["close"]))
    except (KeyError, TypeError, ValueError, OverflowError):
        return False


def requested_ema_evidence(
    prompt: str, bars: list[dict[str, Any]], prefix: dict | None = None
) -> dict[str, Any] | None:
    """Return current and prior values once each has a full period of closes."""
    if not _EMA_NAME.search(prompt):
        return None
    periods = list(
        dict.fromkeys(
            int(period)
            for match in _PERIOD_LIST.finditer(prompt)
            for period in re.findall(r"\d+", match[1])
        )
    )
    closes = [float(bar["close"]) for bar in bars if has_valid_close(bar)]
    # Continue the EMA at the compact-window boundary using the chart's own
    # last prefix value. Never add unseen bars twice, or seed an unknown period.
    seeds = (prefix or {}).get("seeds") or {}
    valid_periods = {p for p in periods[:_MAX_PERIODS] if 1 <= p <= 2000}
    seeded = bool(closes and valid_periods and valid_periods.issubset(seeds))
    count = len(closes) + (prefix["close_count"] if seeded else 0)
    last_valid = bool(bars) and has_valid_close(bars[-1])
    prior_valid = len(bars) > 1 and has_valid_close(bars[-2])
    values = {}
    for period in periods[:_MAX_PERIODS]:
        current = previous = None
        if 1 <= period <= 2000 and count >= period:
            alpha = 2 / (period + 1)
            current = seeds[period] if seeded else closes[0]
            for close in closes if seeded else closes[1:]:
                previous, current = current, close * alpha + current * (1 - alpha)
            if not last_valid:
                previous, current = current, None
            elif count == period:
                previous = None
            if not prior_valid:
                previous = None
        values[period] = {"current": current, "previous": previous}

    pairs = []
    for fast, slow in combinations(sorted(values), 2):
        if not 1 <= fast < slow <= 2000:
            continue
        a, b = values[fast], values[slow]
        relation = cross = None
        if b["current"] is not None:
            relation = _relation(a["current"], b["current"])
        if relation is not None and b["previous"] is not None:
            if relation == "above" and a["previous"] <= b["previous"]:
                cross = "up"
            elif relation == "below" and a["previous"] >= b["previous"]:
                cross = "down"
            else:
                cross = "none"
        pairs.append({"fast": fast, "slow": slow, "relation": relation, "cross": cross})

    return {
        "bars": count,
        "values": values,
        "pairs": pairs,
        "omitted_periods": max(0, len(periods) - _MAX_PERIODS),
    }


def _relation(first: float, second: float) -> str:
    if first > second:
        return "above"
    return "below" if first < second else "equal"


def describe_ema_evidence(evidence: dict[str, Any]) -> str:
    count = evidence["bars"]
    parts = []
    for period, point in evidence["values"].items():
        label = f"EMA({period})"
        if not 1 <= period <= 2000:
            parts.append(f"{label} có chu kỳ ngoài phạm vi 1–2000.")
        elif point["current"] is None and count >= period:
            parts.append(f"{label} thiếu giá đóng cửa tại nến gần nhất.")
        elif point["current"] is None:
            parts.append(f"{label} cần {period} nến, hiện có {count}.")
        else:
            previous = point["previous"]
            detail = (
                f"nến trước {previous:,.2f} đ"
                if previous is not None
                else "nến trước chưa đủ dữ liệu"
            )
            parts.append(f"{label}: {point['current']:,.2f} đ ({detail}).")
    for pair in evidence["pairs"]:
        fast, slow = pair["fast"], pair["slow"]
        direction = {"above": "ở trên", "below": "ở dưới", "equal": "bằng"}.get(pair["relation"])
        if direction:
            parts.append(f"EMA({fast}) {direction} EMA({slow}).")
        event = pair["cross"]
        if event is None and count >= slow + 1:
            parts.append(
                f"Thiếu giá đóng cửa để xét giao cắt EMA({fast})/EMA({slow}) trên hai nến gần nhất."
            )
        elif event is None:
            parts.append(f"Cần {slow + 1} nến để xét giao cắt EMA({fast})/EMA({slow}).")
        elif event == "none":
            parts.append("Hai đường không giao cắt tại nến gần nhất.")
        else:
            verb = "cắt lên" if event == "up" else "cắt xuống"
            parts.append(f"EMA({fast}) {verb} EMA({slow}) tại nến gần nhất.")
    if evidence["omitted_periods"]:
        parts.append(f"Đã tính {_MAX_PERIODS} chu kỳ đầu tiên theo yêu cầu.")
    return " ".join(parts) or "Cần nêu chu kỳ EMA để tính trên các nến được gửi."
