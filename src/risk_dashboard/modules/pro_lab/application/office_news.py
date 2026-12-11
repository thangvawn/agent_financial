"""Build a bounded, point-in-time sample from Northstar's public press feed."""

import json
import logging
import os
import sqlite3
from contextlib import closing
from datetime import date, datetime, time, timedelta, timezone
from pathlib import Path
from urllib.parse import urlsplit

from risk_dashboard.modules.market_portfolio.application.company_reference import listed_company
from risk_dashboard.modules.news_intelligence.application.rss_producer import _canonical_url
from risk_dashboard.modules.pro_lab.application.vn_news_identity import (
    domestic_tag_identifies,
    issuer_matcher,
    issuer_names,
    subsidiary_only,
    vn_code,
)
from risk_dashboard.platform.database.config import get_db_path, project_root

UTC = timezone.utc
LOG = logging.getLogger(__name__)


def _timestamp(value):
    stamp = datetime.fromisoformat(value.replace("Z", "+00:00"))
    if stamp.tzinfo is None:
        raise ValueError("missing timezone")
    return stamp.astimezone(UTC)


def public_news_snapshot(ticker, day):
    code = vn_code(ticker)
    if not code:
        return None
    try:
        end = date.fromisoformat(day)
        start = end - timedelta(days=30)
        stop = datetime.combine(end + timedelta(days=1), time.min, UTC)
    except (ValueError, OverflowError):
        return None
    now = datetime.now(UTC)
    lower = datetime.combine(start, time.min, UTC)
    listing = listed_company(project_root() / "data/vn_market", code)
    names = issuer_names(code, listing.get("name", ""))
    articles = []
    snapshot = {
        "ticker": ticker.upper(),
        "names": names,
        "start": start.isoformat(),
        "end": day,
        "articles": articles,
    }
    if lower > now:
        return snapshot
    # Prefer explicit tags. Recover untagged headlines only on issuer identity.
    matches = issuer_matcher(code, names)
    press_matches = issuer_matcher(code, names, domestic_press=True)
    seen = set()
    path = Path(os.getenv("NORTHSTAR_OFFICE_NEWS_DB") or get_db_path()).expanduser().resolve()
    try:
        with closing(sqlite3.connect(path.as_uri() + "?mode=ro", uri=True, timeout=0.4)) as db:
            db.execute("PRAGMA query_only=ON")
            columns = {r[1] for r in db.execute("PRAGMA table_info(news_articles)")}
            known_at = (
                "coalesce(press_known_at, fetched_at)"
                if "press_known_at" in columns
                else "fetched_at"
            )
            verified = "press_date_verified" if "press_date_verified" in columns else "NULL"
            # Both expressions are selected from fixed SQL literals above.
            rows = db.execute(
                f"""
                SELECT headline, source, url, published_at, {known_at},
                       tickers_json, region, {verified}
                FROM news_articles WHERE sort_ts >= ? AND sort_ts <= ?
                ORDER BY sort_ts DESC, article_id
            """,
                (int(lower.timestamp()), int(min(stop, now).timestamp())),
            )
            for headline, publisher, url, published, fetched, tags, region, date_verified in rows:
                try:
                    tagged = json.loads(tags)
                    if not isinstance(tagged, list):
                        continue
                    domestic = str(region).lower() == "vn"
                    tagged_here = (
                        domestic and names and code in tagged and domestic_tag_identifies(code)
                    )
                    identified = (press_matches if domestic else matches)(headline)
                    if not (tagged_here or identified) or subsidiary_only(
                        code, headline, press_matches
                    ):
                        continue
                    pub, known = _timestamp(published), _timestamp(fetched)
                    # Legacy RSS parsed publisher dates to whole seconds but synthesized
                    # missing dates with datetime.now(), which carries microseconds.
                    if date_verified == 0 or (date_verified is None and pub.microsecond):
                        continue
                    if not (lower <= pub <= known < stop and known <= now):
                        continue
                    parsed = urlsplit(url)
                    if (
                        parsed.scheme not in {"http", "https"}
                        or not parsed.hostname
                        or parsed.username
                        or parsed.password
                        or len(url) > 2048
                        or any(c.isspace() or ord(c) < 32 or c in "<>\\" for c in url)
                    ):
                        continue
                    link = _canonical_url(url)
                    title, source = " ".join(headline.split()), " ".join(publisher.split())
                    if not title or not source or link in seen:
                        continue
                except (ValueError, AttributeError, TypeError, OverflowError):
                    continue
                articles.append(
                    {
                        "title": title[:600],
                        "publisher": source[:150],
                        "link": link,
                        "published": pub.isoformat(),
                        "known": known.isoformat(),
                    }
                )
                seen.add(link)
                if len(articles) == 64:
                    break
    except sqlite3.Error as exc:
        snapshot["unavailable"] = True
        LOG.warning("Office public news cache unavailable (%s)", type(exc).__name__)
    return snapshot
