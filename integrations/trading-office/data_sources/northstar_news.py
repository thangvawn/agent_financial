"""Read a run-scoped public news sample; no database or account access here."""

from datetime import datetime

from tradingagents.dataflows.config import get_config
from tradingagents.dataflows.symbols import normalize_symbol
from tradingagents.dataflows.vendors.vn_news_identity import issuer_names, vn_code
from tradingagents.dataflows.vendors.yahoo.news_format import format_articles


def get_public_headlines(ticker, start_date, end_date):
    cfg = get_config()
    snapshot = cfg.get("public_news") or {}
    symbol = normalize_symbol(ticker)
    if (
        symbol != snapshot.get("ticker")
        or start_date < snapshot["start"]
        or end_date > snapshot["end"]
    ):
        return "DATA_EMPTY: outside the Northstar public news snapshot."
    if snapshot.get("unavailable"):
        return "DATA_UNAVAILABLE: Northstar public news archive could not be read."
    articles = [
        dict(
            title=r["title"],
            publisher=r["publisher"],
            link=r["link"],
            pub_date=datetime.fromisoformat(r["published"]),
            summary="",
        )
        for r in snapshot["articles"]
        if start_date <= r["published"][:10] <= end_date and r["known"][:10] <= end_date
    ]
    if not articles:
        return "DATA_EMPTY: no matching dated Northstar press articles in this sample."
    limit = max(1, min(64, int(cfg["news_article_limit"])))
    return (
        f"## Northstar · {symbol} · {start_date}..{end_date} UTC\n"
        "Publisher-attributed headlines from the public press archive.\n\n"
        + format_articles(articles[:limit])
    )


def vn_names(symbol):
    code = vn_code(symbol)
    if not code:
        return ()
    snapshot = get_config().get("public_news") or {}
    if snapshot.get("ticker") == symbol:
        return tuple(snapshot["names"])
    return issuer_names(code)


def archive_references(contents, *, vi):
    """Cite only public archive rows actually returned by get_news to this analyst."""
    cfg = get_config()
    snapshot = cfg.get("public_news") or {}
    prefix = f"## Northstar · {snapshot.get('ticker')} · "
    links = {
        line[6:]
        for content in contents
        if isinstance(content, str) and content.startswith(prefix)
        for line in content.splitlines()
        if line.startswith("Link: ")
    }
    if not links:
        return ""
    label = "Bài báo gốc" if vi else "Source article"
    refs = []
    for row in snapshot.get("articles", []):
        if row["link"] in links:
            # Escape Markdown from the feed. Keep the link destination server-supplied.
            title, publisher = (_quote_text(row[field]) for field in ("title", "publisher"))
            refs.append(
                f"> {publisher} · {row['published']} · {title} · [{label}](<{row['link']}>)"
            )
    return "\n\n".join(refs)


def _quote_text(value):
    return "".join("\\" + c if c in r"\[]()*_`<>" else c for c in value)
