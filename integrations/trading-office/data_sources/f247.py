"""Public, dated replies from a bounded sample of F247 issuer discussion threads."""

import re
from datetime import UTC, datetime
from html.parser import HTMLParser

import requests
from tradingagents.dataflows.symbols import normalize_symbol
from tradingagents.dataflows.vendors.northstar_news import vn_names
from tradingagents.dataflows.vendors.public_sentiment import _get_json, _unavailable, _window
from tradingagents.dataflows.vendors.vn_news_identity import (
    issuer_matcher,
    subsidiary_only,
    vn_code,
)

BASE = "https://f247.com"
MAX_TOPICS = 3
MAX_REPLIES = 8
_FINANCIAL = re.compile(
    r"\b(?:cổ phiếu|doanh nghiệp|khối ngoại|định giá|đầu tư|triển vọng|doanh thu|lợi nhuận|"
    r"mua|bán|nắm giữ|giá vốn|tăng trưởng|dòng tiền|thanh khoản|đảo chiều)\b",
    re.I,
)
_SKIP = {"aside", "blockquote", "code", "pre", "script", "style", "a"}


class _ReplyText(HTMLParser):
    """Exclude quoted replies, link previews and markup from the author's own text."""

    def __init__(self):
        super().__init__()
        self.skipped = []
        self.parts = []

    def handle_starttag(self, tag, attrs):
        if tag in _SKIP:
            self.skipped.append(tag)
        elif not self.skipped and tag in {"p", "br", "div", "li"}:
            self.parts.append(" ")

    def handle_endtag(self, tag):
        if self.skipped and tag == self.skipped[-1]:
            self.skipped.pop()

    def handle_data(self, data):
        if not self.skipped:
            self.parts.append(data)


def _stamp(value):
    try:
        when = datetime.fromisoformat(value)
        if when.tzinfo is not None:
            return when.astimezone(UTC)
    except (ValueError, TypeError, OverflowError):
        pass
    return None


def _issuer_thread(topic, code, matches):
    # A dedicated thread supplies issuer context to replies that omit the ticker.
    return (
        isinstance(topic, dict)
        and type(topic.get("id")) is int
        and topic["id"] > 0
        and topic.get("archetype", "regular") == "regular"
        and topic.get("visible") is not False
        and not topic.get("deleted_at")
        and topic.get("tags") in ([code], [code.lower()])
        and isinstance(topic.get("title"), str)
        and matches(topic["title"])
    )


def _read_reply(post, topic_id, code, matches, start, stop):
    if not isinstance(post, dict):
        return None
    number, author = post.get("post_number"), post.get("username")
    if (
        type(number) is not int
        or number < 2
        or post.get("topic_id") != topic_id
        or post.get("post_type") != 1
        or post.get("user_deleted")
        or post.get("hidden")
        or post.get("deleted_at")
        or post.get("wiki")
        or not isinstance(author, str)
        or not re.fullmatch(r"[\w.-]{1,60}", author)
        or author.casefold() in {"system", "discobot"}
        or not isinstance(post.get("cooked"), str)
    ):
        return None
    created = _stamp(post.get("created_at"))
    updated = _stamp(post.get("updated_at"))
    if not created or not updated or not start <= created <= updated < stop:
        return None
    reader = _ReplyText()
    reader.feed(post["cooked"])
    reader.close()
    body = " ".join("".join(reader.parts).split())
    if (
        len(body.split()) < 4
        or subsidiary_only(code, body, matches)
        or not (matches(body) or _FINANCIAL.search(body))
    ):
        return None
    return created, number, f"- [{created.isoformat()}] @{author}: {body[:280]}"


def f247_comments(ticker, start_date, end_date):
    symbol = normalize_symbol(ticker)
    code = vn_code(symbol)
    if not code:
        return "DATA_WITHHELD: F247 issuer discussions apply only to Vietnamese listings."
    start, stop = _window(start_date, end_date)
    if stop <= start:
        return "DATA_WITHHELD: the F247 observation window has not elapsed."
    matches = issuer_matcher(code, vn_names(symbol), domestic_press=True)
    try:
        listing = _get_json(f"{BASE}/tag/{code.lower()}.json", {})["topic_list"]["topics"]
        if not isinstance(listing, list):
            raise ValueError("invalid topic listing")
    except (requests.RequestException, KeyError, TypeError, ValueError) as exc:
        return _unavailable("F247", exc)

    topics = {}
    for topic in listing:
        if _issuer_thread(topic, code, matches):
            last, opened = _stamp(topic.get("last_posted_at")), _stamp(topic.get("created_at"))
            if last and opened and opened < stop and last >= start:
                topics[topic["id"]] = last
    replies, failures = {}, []
    sampled = sorted(topics, key=topics.get, reverse=True)[:MAX_TOPICS]
    for topic_id in sampled:
        try:
            detail = _get_json(f"{BASE}/t/{topic_id}/last.json", {})
            posts = detail["post_stream"]["posts"]
            if not isinstance(posts, list) or detail.get("id") != topic_id:
                raise ValueError("invalid public topic response")
            if not _issuer_thread(detail, code, matches):
                continue
        except (requests.RequestException, KeyError, TypeError, ValueError) as exc:
            failures.append(_unavailable("F247", exc))
            if str(exc) in {"HTTP 401", "HTTP 403", "HTTP 429"}:
                break
            continue
        for post in posts:
            reply = _read_reply(post, topic_id, code, matches, start, stop)
            if reply:
                created, number, line = reply
                url = f"{BASE}/t/{topic_id}/{number}"
                replies[url] = (created, f"{line}\n  Source: {url}")
    if not replies:
        if failures:
            return failures[0]
        return f"DATA_EMPTY: No qualifying public {symbol} replies in the sampled F247 threads."
    rows = sorted(replies.values(), reverse=True)[:MAX_REPLIES]
    return (
        f"## F247 · {symbol} · {start_date}..{end_date} UTC\n"
        f"{len(rows)} public forum replies in this sample. Topic fetch failures: {len(failures)}. "
        "Individual opinions only. Market prices and forum claims are unverified.\n"
        + "\n".join(text for _, text in rows)
    )


def f247_attribution(content):
    links = re.findall(r"^  Source: (https://f247\.com/t/[1-9]\d*/[1-9]\d*)$", content, re.M)
    if not links:
        return ""
    return "**F247** · " + " · ".join(
        f"[#{s.split('/')[-2]}/{s.split('/')[-1]}]({s})" for s in dict.fromkeys(links)
    )
