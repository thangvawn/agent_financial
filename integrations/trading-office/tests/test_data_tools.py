"""Exercise normal Office tool entry points in the packaged engine (Python 3.12)."""
from datetime import datetime, timezone
from io import BytesIO
from pathlib import Path

import pytest


@pytest.fixture
def vendors(monkeypatch):
    wheel, = (Path(__file__).resolve().parents[1] / "packages").glob("*.whl")
    monkeypatch.syspath_prepend(str(wheel))
    from tradingagents.dataflows.vendors import google_news_rss, reddit, reddit_oauth
    for name in ("REDDIT_CLIENT_ID", "REDDIT_CLIENT_SECRET"):
        monkeypatch.delenv(name, raising=False)
    return google_news_rss, reddit, reddit_oauth


def test_news_tool_recovers_out_of_window_headlines_without_leaking_dates(vendors, monkeypatch):
    google, _, _ = vendors
    from tradingagents.agents.tools import get_news
    from tradingagents.dataflows.config import run_config
    from tradingagents.dataflows.router import VENDOR_METHODS

    def item(title, day, publisher="Press", link="https://news.google.com/articles/example"):
        return (f"<item><title>{title}</title><source>{publisher}</source><link>{link}</link>"
                f"<pubDate>{day} Nov 2024 12:00:00 GMT</pubDate></item>")
    feed = "<rss><channel>" + "".join([
        item("Bitcoin transaction volume", 23), item("Bitcoin transaction volume - Press", 23),
        item("Bitcoin later", 26), item("Bitcoin earlier", 20), item("Science news - Bitcoin", 24, "Bitcoin"),
        item("Bitcoin unsigned", 24, ""), item("Bitcoin unsafe link", 24, link="javascript:void(0)"),
    ]) + "</channel></rss>"
    def fetch(req, timeout):
        assert req.full_url.startswith("https://news.google.com/rss/search?")
        assert "before%3A2024-11-26" in req.full_url
        return BytesIO(feed.encode())

    chain = {"tool_vendors": {"get_news": "yfinance,google_news_rss"}}
    monkeypatch.setattr(google, "urlopen", fetch)
    monkeypatch.setitem(VENDOR_METHODS["get_news"], "yfinance", lambda *args: "DATA_UNAVAILABLE: recent feed only")
    with run_config(chain):
        result = get_news.func("BTC-USD", "2024-11-21", "2024-11-25")
        assert "Google News RSS" in result and "source: Press" in result
        assert "2024-11-23T12:00:00+00:00" in result and "Link: https://" in result
        assert result.count("### ") == 1
        for invalid in ("earlier", "later", "Science", "unsigned", "unsafe"):
            assert invalid not in result
        monkeypatch.setitem(VENDOR_METHODS["get_news"], "yfinance", lambda *args: "## News\nYahoo article")
        assert get_news.func("BTC-USD", "2024-11-21", "2024-11-25") == "## News\nYahoo article"


def test_unmatched_rss_does_not_count_as_evidence(vendors, monkeypatch):
    google, _, _ = vendors
    from tradingagents.agents.evidence import data_status
    monkeypatch.setattr(google, "urlopen", lambda *a, **kw: BytesIO(b"<rss><channel/></rss>"))
    assert data_status(google.get_dated_headlines("BTC-USD", "2024-11-21", "2024-11-25")) == "unavailable"


def test_oauth_reddit_respects_scope_date_and_provenance(vendors, monkeypatch):
    _, reddit, oauth = vendors
    from tradingagents.agents.evidence import data_status
    monkeypatch.setenv("REDDIT_CLIENT_ID", "client-fixture")
    monkeypatch.setenv("REDDIT_CLIENT_SECRET", "secret-fixture")
    monkeypatch.setattr(reddit, "_fetch_subreddit_rss", lambda *a, **kw: pytest.fail("unexpected anonymous request"))
    calls = []
    def listing(title, sub, day):
        stamp = datetime(2025, 11, day, 16, tzinfo=timezone.utc).timestamp()
        return {"data": {"subreddit": sub, "title": title, "created_utc": stamp,
                         "permalink": f"/r/{sub}/comments/abc123/slug/"}}
    def request(method, url, **kwargs):
        calls.append(url)
        if method == "POST":
            assert kwargs["data"] == {"grant_type":"client_credentials"}
            assert kwargs["auth"] == ("client-fixture", "secret-fixture")
            return {"access_token":"sample-token"}
        assert url.startswith("https://oauth.reddit.com/") and "auth" not in kwargs
        assert kwargs["headers"]["Authorization"] == "Bearer sample-token"
        return {"data":{"children":[listing("BTC inside", "Bitcoin", 23), listing("BTC after", "Bitcoin", 26),
                                    listing("BTC elsewhere", "other", 23)]}}
    monkeypatch.setattr(oauth, "_request", request)
    result = reddit.fetch_reddit_posts("BTC-USD", start_date="2025-11-21", end_date="2025-11-25")
    assert data_status(result) == "available" and len(calls) == 2
    assert "BTC inside" in result and "https://www.reddit.com/r/Bitcoin/comments/abc123/slug/" in result
    assert "BTC after" not in result and "elsewhere" not in result
    monkeypatch.delenv("REDDIT_CLIENT_SECRET")
    assert data_status(reddit.fetch_reddit_posts("BTC-USD")) == "unavailable"


def test_oauth_outage_stays_unavailable(vendors, monkeypatch):
    _, reddit, oauth = vendors
    from tradingagents.agents.evidence import data_status
    monkeypatch.setenv("REDDIT_CLIENT_ID", "client-fixture")
    monkeypatch.setenv("REDDIT_CLIENT_SECRET", "secret-fixture")
    def rejected(*args, **kwargs):
        raise ValueError("HTTP 403")
    monkeypatch.setattr(oauth, "_request", rejected)
    result = reddit.fetch_reddit_posts("BTC-USD")
    assert data_status(result) == "unavailable" and "OAuth: HTTP 403" in result
    assert "secret-fixture" not in result


def test_graph_returns_repairable_argument_error_before_contacting_a_vendor(vendors, monkeypatch):
    from langchain_core.messages import AIMessage
    from langgraph.graph import StateGraph, START, END
    from langgraph.prebuilt import ToolNode
    from tradingagents.agents.source_tracking import tool_observer
    from tradingagents.agents.state import AgentState
    from tradingagents.agents import tools
    from tradingagents.graph.propagation import Propagator

    calls = []
    def vendor(method, ticker, start, end):
        calls.append((method, ticker, start, end))
        return "## News\nDated article"
    monkeypatch.setattr(tools, "route_to_vendor", vendor)
    graph = StateGraph(AgentState)
    graph.add_node("tools", ToolNode([tools.get_news], wrap_tool_call=tool_observer("news")))
    graph.add_edge(START, "tools")
    graph.add_edge("tools", END)
    app = graph.compile()
    for start, expected in [("bad-date", "error"), ("2024-11-21", "success")]:
        state = Propagator().create_initial_state("BTC-USD", "2024-11-27")
        state["messages"] = [AIMessage(content="", tool_calls=[{
            "name": "get_news", "id": "test-call", "args": {"start_date": start, "end_date": "2024-11-25"},
        }])]
        reply = app.invoke(state)["messages"][-1]
        assert reply.status == expected and reply.tool_call_id == "test-call"
        if expected == "error":
            assert not calls
            assert "YYYY-MM-DD" in reply.content and "retry" in reply.content
            assert reply.artifact["reason_code"] == "invalid_tool_arguments"
    assert calls == [("get_news", "BTC-USD", "2024-11-21", "2024-11-25")]


def test_x_official_search_uses_bearer_and_discards_unattributed_posts(vendors, monkeypatch):
    import json
    from datetime import timedelta
    from urllib.parse import parse_qs, urlsplit
    from tradingagents.dataflows.config import run_config
    from tradingagents.dataflows.vendors import twitter_reach

    now = datetime.now(timezone.utc)
    start, end = (now.date() - timedelta(days=7)).isoformat(), now.date().isoformat()
    monkeypatch.setenv("X_BEARER_TOKEN", "fixture-token")
    def read(req, timeout):
        url = urlsplit(req.full_url)
        assert url.hostname == "api.x.com" and url.path.endswith("/tweets/search/recent")
        assert req.get_header("Authorization") == "Bearer fixture-token"
        params = parse_qs(url.query)
        assert params["query"] == ["$BTC lang:en -is:retweet"]
        assert "." not in params["start_time"][0]
        stamp = (now - timedelta(minutes=30)).isoformat()
        return json.dumps({"includes": {"users": [{"id": "1", "username": "sample"}]},
                           "data": [{"id": "101", "author_id": "1", "created_at": stamp, "text": "$BTC dated post"},
                                    {"id": "102", "author_id": "2", "created_at": stamp, "text": "$BTC unknown author"}]})
    monkeypatch.setattr(twitter_reach, "_read", read)
    with run_config({"twitter_source": "x"}):
        result = twitter_reach.fetch_twitter_posts("BTC-USD", start_date=start, end_date=end)
    assert "https://x.com/sample/status/101" in result and "unknown author" not in result


def test_local_news_precedes_external_sources_and_obeys_both_dates(vendors, monkeypatch):
    google, _, _ = vendors
    from tradingagents.agents.tools import get_news
    from tradingagents.dataflows.config import run_config

    def article(title, published, known):
        return {"title": title, "publisher": "Economic Daily", "link": f"https://press.example/{published}",
                "published": f"2024-11-{published}T12:00:00+00:00",
                "known": f"2024-11-{known}T13:00:00+00:00"}

    snapshot = {"ticker": "FPT.VN", "names": ["Tập đoàn FPT"], "start": "2024-11-01", "end": "2024-11-30",
                "articles": [article("FPT published after cutoff", 26, 26), article("FPT confirmed", 25, 25),
                             article("FPT learned after cutoff", 24, 26), article("FPT before window", 20, 20)]}
    monkeypatch.setattr(google, "urlopen", lambda *a, **kw: pytest.fail("unexpected RSS request"))
    with run_config({"public_news": snapshot, "tool_vendors": {"get_news": "northstar,google_news_rss"}}):
        result = get_news.func("FPT.VN", "2024-11-21", "2024-11-25")
    assert "Northstar" in result and "FPT confirmed (source: Economic Daily)" in result
    assert "2024-11-25T12:00:00+00:00" in result and "https://press.example/25" in result
    assert result.count("### ") == 1


def test_empty_local_sample_falls_back_to_vietnamese_issuer_rss(vendors, monkeypatch):
    from urllib.parse import parse_qs, urlsplit
    from xml.etree import ElementTree as ET
    from tradingagents.agents.tools import get_news
    from tradingagents.dataflows.config import run_config

    google, _, _ = vendors
    snapshot = {"ticker": "FPT.VN", "names": ["Tập đoàn FPT"], "start": "2024-11-01", "end": "2024-11-30",
                "articles": []}
    channel = ET.Element("channel")
    feed = ET.Element("rss")
    feed.append(channel)
    for day, title in [(21, "Tập đoàn FPT công bố doanh thu"), (25, "Cổ phiếu FPT tăng"),
                       (22, "FPT Retail mở cửa hàng"), (23, "Viễn thông FPT báo lãi"),
                       (24, "Doanh nghiệp khác công bố doanh thu"), (26, "Tập đoàn FPT ngoài kỳ")]:
        item = ET.SubElement(channel, "item")
        for tag, value in {"title": title, "source": "Báo Đầu tư", "link": f"https://press.example/{day}",
                           "pubDate": f"{day} Nov 2024 12:00:00 GMT"}.items():
            ET.SubElement(item, tag).text = value

    requests = []

    def fetch(req, timeout):
        requests.append(urlsplit(req.full_url))
        return BytesIO(ET.tostring(feed, encoding="utf-8"))

    monkeypatch.setattr(google, "urlopen", fetch)
    with run_config({"public_news": snapshot, "tool_vendors": {"get_news": "northstar,google_news_rss"}}):
        result = get_news.func("FPT.VN", "2024-11-21", "2024-11-25")
    request, = requests
    assert request.hostname == "news.google.com"
    query = parse_qs(request.query)
    assert (query["hl"], query["gl"], query["ceid"]) == (["vi"], ["VN"], ["VN:vi"])
    for term in ('"Tập đoàn FPT"', '"cổ phiếu FPT"', "after:2024-11-20", "before:2024-11-26"):
        assert term in query["q"][0]
    assert "Google News RSS" in result and result.count("### ") == 2
    assert "Tập đoàn FPT công bố doanh thu (source: Báo Đầu tư)" in result
    assert "Cổ phiếu FPT tăng (source: Báo Đầu tư)" in result


def test_news_report_cites_only_returned_archive_rows(vendors):
    from langchain_core.messages import ToolMessage
    from tradingagents.agents.report_quality import guard_report
    from tradingagents.agents.tools import get_news
    from tradingagents.dataflows.config import run_config
    from tradingagents.graph.analyst_execution import ANALYST_NODE_SPECS
    known = "2024-11-25T12:00:00+00:00"
    visible = {"title": "Issuer statement", "publisher": "Daily", "link": "https://press.example/1",
               "published": known, "known": known}
    snapshot = {"ticker": "FPT.VN", "names": [], "start": "2024-11-01", "end": "2024-11-30",
                "articles": [visible, {**visible, "link": "https://press.example/2", "known": "2024-11-28"}]}
    with run_config({"public_news": snapshot, "tool_vendors": {"get_news": "northstar"}}):
        fetched = get_news.func("FPT.VN", "2024-11-21", "2024-11-25")
        state = {"messages": [ToolMessage(fetched, name="get_news", tool_call_id="1")], "trade_date": "2024-11-25"}
        guarded = guard_report(ANALYST_NODE_SPECS["news"], state, {"news_report": "The publisher reports earnings."})
        assert visible["link"] in guarded["news_report"] and visible["title"] in guarded["news_report"]
        assert "https://press.example/2" not in guarded["news_report"]


def test_unreadable_archive_is_distinct_from_empty_archive(vendors):
    from tradingagents.agents.evidence import data_status
    from tradingagents.agents.tools import get_news
    from tradingagents.dataflows.config import run_config
    snapshot = {"ticker": "FPT.VN", "names": [], "start": "2024-11-01", "end": "2024-11-30",
                "articles": [], "unavailable": True}
    with run_config({"public_news": snapshot, "tool_vendors": {"get_news": "northstar"}}):
        assert data_status(get_news.func("FPT.VN", "2024-11-21", "2024-11-25")) == "unavailable"
