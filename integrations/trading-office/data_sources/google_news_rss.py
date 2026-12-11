"""Dated, attributed headlines for the Office get_news fallback."""
import re
from datetime import UTC, date, datetime, timedelta
from email.utils import parsedate_to_datetime
from urllib.error import URLError
from urllib.parse import urlencode, urlsplit
from urllib.request import Request, urlopen
from xml.etree import ElementTree

from tradingagents.dataflows.config import get_config
from tradingagents.dataflows.errors import VendorUnavailableError
from tradingagents.dataflows.symbols import normalize_symbol
from tradingagents.dataflows.vendors.northstar_news import vn_names
from tradingagents.dataflows.vendors.vn_news_identity import issuer_matcher, vn_code
from tradingagents.dataflows.vendors.yahoo.news_format import format_articles

# Use distinctive asset names when they are known. A bare short stock symbol
# such as A, IT or ON is too ambiguous to establish headline relevance.
ASSET_SEARCH_NAMES = {"BTC-USD": "Bitcoin", "ETH-USD": "Ethereum", "SOL-USD": "Solana",
          "NVDA": "Nvidia", "MSFT": "Microsoft", "TSLA": "Tesla"}
_MAX_FEED = 2_000_000


def get_dated_headlines(ticker: str, start_date: str, end_date: str) -> str:
    symbol = normalize_symbol(ticker)
    start, end = date.fromisoformat(start_date), date.fromisoformat(end_date)
    if start > end:
        raise ValueError("start_date must be on or before end_date")
    alias = ASSET_SEARCH_NAMES.get(symbol)
    term = f'"{alias}"' if alias else f'"{symbol}" stock'
    code = vn_code(symbol)
    locale = {"hl": "en-US", "gl": "US", "ceid": "US:en"}
    if code:
        names = vn_names(symbol)
        term = "(" + " OR ".join(f'"{n}"' for n in (*names, f"cổ phiếu {code}")) + ")"
        locale = {"hl": "vi", "gl": "VN", "ceid": "VN:vi"}
    # Search operators only select candidates. Each item's UTC date is checked below.
    query = f"{term} after:{start - timedelta(days=1)} before:{end + timedelta(days=1)}"
    params = urlencode({"q": query, **locale})
    req = Request("https://news.google.com/rss/search?" + params,
                  headers={"User-Agent": "NorthstarOffice/1.0", "Accept": "application/rss+xml"})
    try:
        with urlopen(req, timeout=8) as response:
            raw = response.read(_MAX_FEED + 1)
        if len(raw) > _MAX_FEED:
            raise ValueError("feed exceeds size limit")
        channel = ElementTree.fromstring(raw).find("channel")
        if channel is None:
            raise ValueError("missing RSS channel")
    except (URLError, OSError, ElementTree.ParseError, ValueError) as exc:
        raise VendorUnavailableError(f"Google News RSS unavailable ({type(exc).__name__})") from exc

    quoted = re.escape(symbol)
    pattern = rf"(?:\$|(?:NASDAQ|NYSE|HOSE|HNX)\s*:\s*|\(){quoted}(?![\w.-])"
    if any(ch in symbol for ch in ".-"):
        pattern += rf"|(?<![\w.-]){quoted}(?![\w.-])"
    if alias:
        pattern += rf"|(?<![\w.-]){re.escape(alias)}(?![\w.-])"
    relevant = issuer_matcher(code, names, domestic_press=True) if code else re.compile(pattern, re.I).search
    now = datetime.now(UTC)
    articles, seen = [], set()
    for item in channel.findall("item"):
        title, publisher, link = ((item.findtext(field) or "").strip() for field in ("title", "source", "link"))
        headline = title.removesuffix(" - " + publisher).strip()
        if not publisher or not headline or not relevant(headline):
            continue
        try:
            published = parsedate_to_datetime(item.findtext("pubDate") or "")
            parsed = urlsplit(link)
        except (ValueError, TypeError, OverflowError):
            continue
        if parsed.scheme not in ("https", "http") or not parsed.hostname or parsed.username or parsed.password:
            continue
        if published.tzinfo is None or published > now or not start <= published.astimezone(UTC).date() <= end:
            continue
        key = (headline.casefold(), publisher.casefold())
        if key in seen:
            continue
        seen.add(key)
        articles.append(dict(title=headline, publisher=publisher, pub_date=published, link=link, summary=""))

    if not articles:
        return f"DATA_UNAVAILABLE: Google News RSS has no attributable, relevant dated sample for {symbol} in {start}..{end}."
    articles.sort(key=lambda a: a["pub_date"], reverse=True)
    limit = max(1, min(100, int(get_config()["news_article_limit"])))
    return (f"## {symbol} headlines from Google News RSS, {start}..{end}\n\n"
            "Publisher-attributed headline sample; not full articles or complete coverage.\n\n"
            + format_articles(articles[:limit]))
