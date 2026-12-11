"""Public, dated inputs for the Office sentiment analyst."""
import json
import re
from datetime import UTC, date, datetime, time, timedelta
from html.parser import HTMLParser

import requests
from tradingagents.dataflows.symbols import normalize_symbol
from tradingagents.dataflows.vendors.google_news_rss import ASSET_SEARCH_NAMES
from tradingagents.dataflows.vendors.northstar_news import vn_names
from tradingagents.dataflows.vendors.vn_news_identity import issuer_matcher, vn_code

HN_API = "https://hn.algolia.com/api/v1/search_by_date"
FEAR_GREED_API = "https://api.alternative.me/fng/"
FEAR_GREED_SOURCE = "https://alternative.me/crypto/fear-and-greed-index/"


class _CommentText(HTMLParser):
    def __init__(self):
        super().__init__()
        self.parts = []

    def handle_starttag(self, tag, attrs):
        if tag in {"p", "br", "pre"}:
            self.parts.append(" ")

    def handle_data(self, data):
        self.parts.append(data)


def _get_json(url, params):
    with requests.get(url, params=params, headers={"User-Agent": "NorthstarOffice/1.0", "Accept": "application/json"},
                      timeout=(3, 8), stream=True, allow_redirects=False) as response:
        if response.status_code != 200:
            raise ValueError(f"HTTP {response.status_code}")
        # Limit the decoded body as well as the number of requested rows.
        body = bytearray()
        for chunk in response.iter_content(65536):
            body.extend(chunk)
            if len(body) > 2_000_000:
                raise ValueError("response too large")
    return json.loads(body)


def _window(start_date, end_date):
    start = datetime.combine(date.fromisoformat(start_date), time.min, UTC)
    end = datetime.combine(date.fromisoformat(end_date) + timedelta(days=1), time.min, UTC)
    if end <= start:
        raise ValueError("invalid date range")
    return start, min(end, datetime.now(UTC))


def _unavailable(name, exc):
    detail = str(exc)
    reason = detail if re.fullmatch(r"HTTP [0-9]{3}", detail) else type(exc).__name__
    return f"DATA_UNAVAILABLE: {name} could not provide a verified sample ({reason})."


def hacker_news_comments(ticker, start_date, end_date, limit=15):
    symbol = normalize_symbol(ticker)
    alias = ASSET_SEARCH_NAMES.get(symbol)
    # An ordinary word like "ON" is insufficient to identify a stock in a comment.
    identifiers = [rf"(?:\$|(?:NASDAQ|NYSE|HOSE|HNX)\s*:\s*){re.escape(symbol)}(?![\w.-])"]
    if alias:
        identifiers.append(rf"(?<!\w){re.escape(alias)}(?!\w)")
    if any(c in symbol for c in '.-'):
        identifiers.append(rf"(?<![\w.-]){re.escape(symbol)}(?![\w.-])")
    relevant = re.compile("|".join(identifiers), re.I).search
    code = vn_code(symbol)
    if code:
        relevant = issuer_matcher(code, vn_names(symbol))

    start, stop = _window(start_date, end_date)
    if stop <= start:
        return "DATA_UNAVAILABLE: the Hacker News window has not elapsed."

    params = {"query": code or alias or symbol, "tags": "comment", "hitsPerPage": 100,
              "numericFilters": f"created_at_i>={int(start.timestamp())},created_at_i<{int(stop.timestamp())}",
              "attributesToRetrieve": "objectID,author,created_at_i,comment_text", "attributesToHighlight": ""}
    try:
        hits = _get_json(HN_API, params)["hits"]
        if not isinstance(hits, list):
            raise ValueError("invalid hits")
    except (requests.RequestException, KeyError, TypeError, ValueError) as exc:
        return _unavailable("Hacker News", exc)

    comments = {}
    for hit in hits:
        if not isinstance(hit, dict):
            continue
        item, author, stamp, raw = (hit.get(k) for k in ("objectID", "author", "created_at_i", "comment_text"))
        if not isinstance(item, str) or not re.fullmatch(r"[1-9][0-9]*", item) or item in comments:
            continue
        if type(stamp) is not int or not start.timestamp() <= stamp < stop.timestamp():
            continue
        if not isinstance(author, str) or not author.strip() or not isinstance(raw, str):
            continue
        reader = _CommentText()
        reader.feed(raw)
        reader.close()
        text = " ".join("".join(reader.parts).split())
        match = relevant(text)
        if not match:
            continue
        offset = max(0, match.start() - 180)
        excerpt = ("…" if offset else "") + text[offset:offset + 460] + ("…" if len(text) > offset + 460 else "")
        published = datetime.fromtimestamp(stamp, UTC).isoformat()
        comments[item] = (stamp, f"- [{published}] @{author}: {excerpt}\n  Source: https://news.ycombinator.com/item?id={item}")
    if not comments:
        return f"DATA_EMPTY: No attributable, dated {symbol} comments matched in the sampled Hacker News search results."

    sample = sorted(comments.values(), reverse=True)[:max(1, min(30, limit))]
    return (f"## Hacker News comments for {symbol} · {start_date}..{end_date} UTC\n"
            f"Source: Hacker News via Algolia. Showing {len(sample)} of {len(comments)} matching unique comments "
            "in the sampled page. Technology-community discussion; not representative of traders.\n"
            + "\n".join(line for _, line in sample))


def hacker_news_attribution(content, start_date, end_date):
    # Only canonical IDs from the separate Source lines, never author-provided Markdown.
    ids = re.findall(r"^  Source: https://news\.ycombinator\.com/item\?id=([1-9][0-9]*)$", content, re.M)
    refs = [f"[#{item}](https://news.ycombinator.com/item?id={item})" for item in ids[:3]]
    return f"**Hacker News · Algolia** · {start_date}..{end_date} UTC · " + " · ".join(refs) if refs else ""


def bitcoin_fear_greed(ticker, start_date, end_date):
    if normalize_symbol(ticker) != "BTC-USD":
        return "DATA_WITHHELD: the Alternative.me index applies to Bitcoin only."
    start, stop = _window(start_date, end_date)
    if stop <= start:
        return "DATA_UNAVAILABLE: the Bitcoin sentiment window has not elapsed."
    days_back = (datetime.now(UTC).date() - start.date()).days + 1
    try:
        payload = _get_json(FEAR_GREED_API, {"limit": days_back, "format": "json"})
        rows = payload["data"]
        metadata = payload.get("metadata") or {}
        if not isinstance(metadata, dict) or metadata.get("error") or not isinstance(rows, list):
            raise ValueError("invalid index series")
    except (requests.RequestException, KeyError, TypeError, ValueError) as exc:
        return _unavailable("Alternative.me Crypto Fear & Greed", exc)

    values = {}
    for row in rows:
        if not isinstance(row, dict):
            continue
        stamp, value = str(row.get("timestamp", "")), str(row.get("value", ""))
        if not re.fullmatch(r"[0-9]{1,11}", stamp) or not re.fullmatch(r"[0-9]{1,3}", value):
            continue
        ts, score = int(stamp), int(value)
        if not start.timestamp() <= ts < stop.timestamp() or score > 100:
            continue
        day = datetime.fromtimestamp(ts, UTC).date().isoformat()
        if day not in values or ts > values[day][0]:
            values[day] = (ts, score)
    if not values:
        return f"DATA_UNAVAILABLE: Alternative.me returned no dated BTC index observations in {start_date}..{end_date}."

    observations = ", ".join(f"{day}: {values[day][1]}" for day in sorted(values))
    return (f"**Crypto Fear & Greed Index · [Alternative.me]({FEAR_GREED_SOURCE})**\n\n"
            f"BTC · UTC · {start_date}..{end_date} · {len(values)} daily observations (0 = extreme fear, 100 = extreme greed): {observations}.")
