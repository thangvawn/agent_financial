"""Commercial-mode feature guard for non-commercial upstream feeds."""

from __future__ import annotations

import os

_TRUTHY = frozenset({"1", "true", "yes", "on"})


def non_commercial_feed_disabled() -> bool:
    """Return True when COMMERCIAL_DATA_ONLY or DISABLE_NON_COMMERCIAL_FEEDS is enabled.

    In commercial/paid deployments, feeds restricted to personal or research use
    (Yahoo Finance / yfinance, public SSI/VCI/vnstock guest scraping, Exa MCP)
    must not execute outbound requests.
    """
    return any(
        os.getenv(env_var, "").strip().lower() in _TRUTHY
        for env_var in ("COMMERCIAL_DATA_ONLY", "DISABLE_NON_COMMERCIAL_FEEDS")
    )

