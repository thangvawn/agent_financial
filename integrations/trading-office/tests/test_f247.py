"""Exercise the F247 provider and the Sentiment analyst from the deployable wheel."""
import json
from pathlib import Path
import re
from urllib.parse import urlsplit

import pytest


START = "2024-11-20"
END = "2024-11-27"
CREATED = "2024-11-24T09:15:00Z"
LATE = "2024-11-28T12:00:00Z"


@pytest.fixture
def vendor(monkeypatch):
    wheel, = (Path(__file__).resolve().parents[1] / "packages").glob("*.whl")
    monkeypatch.syspath_prepend(str(wheel))
    from tradingagents.dataflows.vendors import f247

    assert str(wheel) in f247.__file__
    return f247


def topic(topic_id=42, **fields):
    return {
        "id": topic_id, "title": "FPT bình luận cổ phiếu", "tags": ["FPT"],
        "slug": "fpt-binh-luan-co-phieu", "visible": True, "archetype": "regular",
        "created_at": "2024-11-19T06:00:00Z", "last_posted_at": CREATED, **fields,
    }


def reply(number, text, **fields):
    return {
        "id": 1000 + number, "topic_id": 42, "post_number": number, "post_type": 1,
        "user_id": 71, "username": "minh_anh", "created_at": CREATED, "updated_at": CREATED,
        "cooked": f"<p>{text}</p>", "hidden": False, "deleted_at": None, **fields,
    }


def mock_forum(monkeypatch, vendor, topics, threads):
    calls = []

    def fetch(url, params):
        target = urlsplit(url)
        assert (target.scheme, target.hostname) == ("https", "f247.com")
        calls.append(target.path)
        if target.path == "/tag/fpt.json":
            value = topics
            if isinstance(value, list):
                value = {"topic_list": {"topics": value}}
        else:
            match = re.fullmatch(r"/t/(\d+)/last\.json", target.path)
            assert match, f"Unexpected forum endpoint {target.path}"
            value = threads[int(match.group(1))]
        if isinstance(value, Exception):
            raise value
        return value

    monkeypatch.setattr(vendor, "_get_json", fetch)
    return calls


def thread(header, posts):
    return {**header, "post_stream": {"posts": posts, "stream": [p["id"] for p in posts]}}


def test_vendor_keeps_only_public_attributed_replies_known_in_window(vendor, monkeypatch):
    first = reply(2, "Tôi theo dõi <b>cổ phiếu FPT</b> &amp; chờ báo cáo.")
    def excluded(number, marker, **fields):
        return reply(number, f"Tôi theo dõi cổ phiếu FPT. {marker}", **fields)

    posts = [
        first, first.copy(),
        excluded(1, "ROOTPOST"), excluded(3, "PRIVATEWHISPER", post_type=4),
        excluded(4, "MODACTION", post_type=2), excluded(5, "HIDDENPOST", hidden=True),
        excluded(6, "DELETEDPOST", deleted_at=CREATED), excluded(7, "NOAUTHOR", username=""),
        excluded(8, "BEFOREWINDOW", created_at="2024-11-19T12:00:00Z"),
        excluded(9, "AFTERWINDOW", created_at=LATE, updated_at=LATE),
        excluded(10, "LATEREDIT", updated_at=LATE),
    ]
    posts.extend([
        reply(11, "Tôi theo dõi lợi nhuận và doanh thu của FPT Retail. SUBSIDIARY"),
        reply(12, '<blockquote>Tôi chờ quý mới của cổ phiếu FPT. QUOTEDUSER</blockquote>Cảm ơn.'),
        excluded(13, "DELETEDUSER", user_deleted=True),
    ])
    header = topic()
    mock_forum(monkeypatch, vendor, [header], {42: thread(header, posts)})
    content = vendor.f247_comments("FPT.VN", START, END)
    assert content.count("chờ báo cáo") == 1
    assert "minh_anh" in content and CREATED[:10] in content
    assert "cổ phiếu FPT & chờ báo cáo" in content
    assert all(marker not in content for marker in (
        "ROOTPOST", "PRIVATEWHISPER", "MODACTION", "HIDDENPOST", "DELETEDPOST",
        "NOAUTHOR", "BEFOREWINDOW", "AFTERWINDOW", "LATEREDIT", "SUBSIDIARY", "QUOTEDUSER", "DELETEDUSER",
    ))
    references = vendor.f247_attribution(content)
    assert re.search(r"https://f247\.com/t/(?:[\w-]+/)?42/2\b", references)


def test_subsidiary_and_private_topics_are_excluded(vendor, monkeypatch):
    from tradingagents.agents.evidence import data_status

    subsidiary = topic(43, title="FPT Retail (FRT) cập nhật chuỗi Long Châu")
    private = topic(44, visible=False)
    topics = [subsidiary, private]
    threads = {
        item["id"]: thread(item, [reply(2, "Tôi thấy doanh thu quý này tăng.", topic_id=item["id"])])
        for item in topics
    }
    mock_forum(monkeypatch, vendor, topics, threads)
    content = vendor.f247_comments("FPT.VN", START, END)
    assert data_status(content) == "empty"
    assert not vendor.f247_attribution(content)


@pytest.mark.parametrize(("location", "failure"), [
    ("tag", ValueError("HTTP 429")), ("thread", ValueError("HTTP 429")),
    ("tag", {"topic_list": {"topics": None}}), ("thread", {**topic(), "post_stream": {"posts": None}}),
])
def test_failed_fetch_cannot_be_evidence_or_a_successful_empty_sample(vendor, monkeypatch, location, failure):
    from tradingagents.agents.evidence import data_status

    mock_forum(monkeypatch, vendor, failure if location == "tag" else [topic()], {42: failure})
    content = vendor.f247_comments("FPT.VN", START, END)
    assert data_status(content) == "unavailable"
    assert not vendor.f247_attribution(content)
    if isinstance(failure, ValueError):
        assert "429" in content


@pytest.mark.parametrize("ticker", ["AAPL", "BTC-USD"])
def test_vendor_skips_non_vietnamese_symbols(vendor, monkeypatch, ticker):
    monkeypatch.setattr(vendor, "_get_json", lambda *_: pytest.fail("unexpected F247 request"))
    assert vendor.f247_comments(ticker, START, END).startswith("DATA_WITHHELD")


@pytest.mark.parametrize("ticker", ["FPT.VN", "AAPL"])
def test_analyst_evidence_quality_and_report_links(vendor, monkeypatch, ticker):
    from langchain_core.messages import AIMessage
    from tradingagents.agents.analysts import sentiment_analyst as analyst
    from tradingagents.agents.report_quality import guard_report
    from tradingagents.dataflows.config import run_config
    from tradingagents.graph.analyst_execution import ANALYST_NODE_SPECS

    messages_seen = []

    class RecordingModel:
        def with_structured_output(self, schema):
            raise NotImplementedError

        def invoke(self, messages):
            messages_seen.append(messages)
            return AIMessage(content="Một người dùng đang theo dõi kết quả quý của FPT.")

    header = topic()
    marker = "Tôi theo dõi cổ phiếu FPT, chờ số liệu quý tới."
    calls = mock_forum(monkeypatch, vendor, [header], {42: thread(header, [reply(2, marker)])})
    monkeypatch.setattr(analyst, "jev_screen", lambda *_: None)
    monkeypatch.setattr(analyst.get_news, "func", lambda *_: "DATA_EMPTY: no press")
    monkeypatch.setattr(analyst, "fetch_stocktwits_messages", lambda *a, **kw: "DATA_EMPTY: no posts")
    monkeypatch.setattr(analyst, "hacker_news_comments", lambda *a, **kw: "DATA_EMPTY: no comments")
    state = {"company_of_interest": ticker, "trade_date": END, "asset_type": "stock", "messages": []}
    with run_config({"twitter_source": "disabled", "sentiment_reddit_enabled": False, "output_language": "Vietnamese"}):
        result = analyst.create_sentiment_analyst(RecordingModel())(state)
        guarded = guard_report(ANALYST_NODE_SPECS["social"], state, result)
    quality = guarded["sentiment_quality"]
    sources = {s["source"]: s["data_status"] for s in quality["sources"]}
    if ticker == "AAPL":
        assert calls == [] and messages_seen == []
        assert "f247" not in sources and guarded["sentiment_evidence"] == []
        return
    assert sources["f247"] == "available"
    assert guarded["sentiment_evidence"] == ["f247"] and quality["report_status"] == "accepted"
    messages, = messages_seen
    payload = json.loads(messages[-1].content.split("\n", 1)[1])
    assert marker in payload["f247"]["content"] and marker not in messages[0].content
    assert re.search(r"https://f247\.com/t/(?:[\w-]+/)?42/2\b", guarded["sentiment_report"])
