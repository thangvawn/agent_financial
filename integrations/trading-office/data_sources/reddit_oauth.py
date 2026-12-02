"""Read-only Reddit search through the configured approved application's OAuth grant."""
import math
import time
import os
import re

import requests


def configured():
    return bool(os.getenv("REDDIT_CLIENT_ID") or os.getenv("REDDIT_CLIENT_SECRET"))


def _request(method, url, **kwargs):
    response = requests.request(method, url, allow_redirects=False, **kwargs)
    if response.status_code != 200:
        raise ValueError(f"HTTP {response.status_code}")
    return response.json()


def search_posts(ticker, subreddits, limit, timeout):
    ident = os.getenv("REDDIT_CLIENT_ID", "").strip()
    secret = os.getenv("REDDIT_CLIENT_SECRET", "").strip()
    if not ident or not secret:
        return None, "incomplete Reddit OAuth client credentials"
    if not subreddits or not all(re.fullmatch(r"[A-Za-z0-9_]+", sub) for sub in subreddits):
        return None, "invalid subreddit"
    headers = {"User-Agent": os.getenv("REDDIT_USER_AGENT") or "NorthstarOffice/1.0 (analysis tools)"}
    try:
        token = _request("POST", "https://www.reddit.com/api/v1/access_token",
                         headers=headers, auth=(ident, secret), data={"grant_type": "client_credentials"},
                         timeout=timeout).get("access_token")
        if not isinstance(token, str) or not token:
            return None, "OAuth grant returned no token"
        endpoint = "https://oauth.reddit.com/r/" + "+".join(subreddits) + "/search"
        listing = _request("GET", endpoint, headers={**headers, "Authorization": "Bearer " + token},
                           params={"q": ticker, "restrict_sr": "on", "sort": "new", "t": "week",
                                   "limit": min(limit, 100), "raw_json": 1}, timeout=timeout)
        children = listing["data"]["children"]
        if not isinstance(children, list):
            return None, "invalid Reddit listing"
    except (requests.RequestException, ValueError, KeyError, TypeError, AttributeError) as exc:
        # Expose status codes, never response bodies, headers or credentials.
        reason = str(exc) if re.fullmatch(r"HTTP [0-9]{3}", str(exc)) else type(exc).__name__
        return None, reason

    allowed = {sub.lower() for sub in subreddits}
    posts = []
    for child in children:
        p = child.get("data") if isinstance(child, dict) else None
        if not isinstance(p, dict):
            continue
        sub, title, stamp = p.get("subreddit"), p.get("title"), p.get("created_utc")
        if not isinstance(sub, str) or sub.lower() not in allowed or not isinstance(title, str) or not title.strip():
            continue
        if isinstance(stamp, bool) or not isinstance(stamp, (int, float)) or not math.isfinite(stamp) or not 0 < stamp <= time.time():
            continue
        path = p.get("permalink")
        if not isinstance(path, str) or not re.fullmatch(rf"/r/{re.escape(sub)}/comments/[a-z0-9]+(?:/[\w-]*)?/?", path, re.I):
            continue
        posts.append({"subreddit": sub, "title": title, "selftext": p["selftext"] if isinstance(p.get("selftext"), str) else "",
                      "created_utc": stamp, "permalink": "https://www.reddit.com" + path})
    if children and not posts:
        return None, "no attributable dated posts in Reddit listing"
    return posts, ""
