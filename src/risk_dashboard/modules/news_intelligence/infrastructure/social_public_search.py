"""Domain-scoped public index search inside the isolated collector environment.

No platform login, cookies or paid credentials. Uses the anonymous search quota.
Results are still checked against canonical post URLs by AgentReachAdapter.
"""

from __future__ import annotations

import json
import os
from urllib.error import HTTPError

DOMAINS = {
    "facebook": ["facebook.com"],
    "tiktok": ["tiktok.com"],
    "x": ["x.com", "twitter.com"],
    "threads": ["threads.com", "threads.net"],
}


class SearchUnavailable(ValueError):
    """The index returned request metadata without a results contract."""


def parse_search_results(raw: str, count: int) -> list[dict]:
    result = json.loads(raw)
    if isinstance(result, dict) and "requestId" in result and "results" not in result:
        raise SearchUnavailable("Public index did not return results")
    if not isinstance(result, dict) or not isinstance(result.get("results"), list):
        raise ValueError("Search did not return a results array")
    items = []
    for item in result["results"][:count]:
        if not isinstance(item, dict) or any(
            item.get(field) is not None and not isinstance(item[field], str)
            for field in ("url", "title", "author", "publishedDate", "text")
        ):
            raise ValueError("Search returned a malformed result")
        items.append(
            {
                "url": item.get("url"),
                "title": item.get("title"),
                "author": item.get("author"),
                "published_at": item.get("publishedDate"),
                "text": item.get("text"),
            }
        )
    return items


def search_public_posts(platform: str, query: str, limit: int, timeout: float) -> list[dict]:
    from agent_reach.channels import web
    from agent_reach.runtime.result import ReachError

    if any(
        os.getenv(env_var, "").strip().lower() in {"1", "true", "yes", "on"}
        for env_var in ("COMMERCIAL_DATA_ONLY", "DISABLE_NON_COMMERCIAL_FEEDS")
    ):
        raise ReachError("DISABLED", "Non-commercial search disabled in commercial mode.")

    count = min(max(limit, 1) * 3, 18)
    try:
        # Advanced search enforces domains; a semantic `site:` query does not.
        web._EXA_MCP = "https://mcp.exa.ai/mcp?tools=web_search_advanced_exa"
        raw = web._exa_call(
            "web_search_advanced_exa",
            {
                "query": query,
                "includeDomains": DOMAINS[platform],
                "numResults": count,
                "type": "lite",
                "textMaxCharacters": 6000,
            },
            timeout,
        )
        return parse_search_results(raw, count)
    except SearchUnavailable as exc:
        raise ReachError("SEARCH_UNAVAILABLE", "Public index did not return results") from exc
    except ValueError as exc:
        raise ReachError("INVALID_PAYLOAD", "Public search response is malformed") from exc
    except HTTPError as exc:
        if exc.code in {402, 429}:
            raise ReachError("SEARCH_QUOTA", "Public search quota reached") from None
        raise
    except ReachError as exc:
        if exc.code == "RATE_LIMITED":
            raise ReachError("SEARCH_QUOTA", "Public search quota reached") from None
        raise
