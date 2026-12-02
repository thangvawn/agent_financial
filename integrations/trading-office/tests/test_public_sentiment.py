"""Run with the Office Python environment and the wheel used by Docker."""
from datetime import UTC, datetime
import json
from pathlib import Path

import pytest


@pytest.fixture
def sources(monkeypatch):
    wheel, = (Path(__file__).resolve().parents[1] / "packages").glob("*.whl")
    monkeypatch.syspath_prepend(str(wheel))
    from tradingagents.dataflows.vendors import public_sentiment
    return public_sentiment


def timestamp(day):
    return int(datetime(2024, 11, day, tzinfo=UTC).timestamp())


def comment(ident, day, text, author="alice"):
    return {"objectID": ident, "created_at_i": timestamp(day), "comment_text": text, "author": author}


def test_hn_filters_attributed_dated_relevant_text_and_deduplicates(sources, monkeypatch):
    def fetch(url, params):
        assert url == "https://hn.algolia.com/api/v1/search_by_date"
        assert params["query"] == "Bitcoin" and params["tags"] == "comment"
        assert params["numericFilters"] == f"created_at_i>={timestamp(20)},created_at_i<{timestamp(28)}"
        return {"hits": [comment("1", 20, "Using <b>Bitcoin</b> &amp; Lightning"), comment("1", 20, "Bitcoin duplicate"),
                         comment("2", 27, "Bitcoin second"), comment("3", 28, "Bitcoin later"),
                         comment("4", 19, "Bitcoin earlier"), comment("5", 23, '<a href="/Bitcoin">off topic</a>'),
                         comment("6", 22, "Bitcoin anonymous", ""), comment("bad", 22, "Bitcoin malformed")]}
    monkeypatch.setattr(sources, "_get_json", fetch)
    text = sources.hacker_news_comments("BTCUSDT", "2024-11-20", "2024-11-27")
    assert "2 of 2" in text and "Bitcoin & Lightning" in text
    assert text.index("id=2") < text.index("id=1") and text.count("Source: https://news.ycombinator.com/item?id=") == 2
    for word in ("duplicate", "earlier", "later", "anonymous", "malformed", "off topic"):
        assert word not in text


def test_hn_ambiguous_symbol_and_empty_or_failed_sources(sources, monkeypatch):
    from tradingagents.agents.evidence import data_status
    hits = [comment("1", 20, "Keep it on"), comment("2", 23, "My $ON position")]
    monkeypatch.setattr(sources, "_get_json", lambda *args: {"hits": hits})
    output = sources.hacker_news_comments("ON", "2024-11-20", "2024-11-27")
    assert "id=2" in output and "id=1" not in output
    hits.clear()
    assert data_status(sources.hacker_news_comments("ON", "2024-11-20", "2024-11-27")) == "empty"
    monkeypatch.setattr(sources, "_get_json", lambda *args: {})
    assert data_status(sources.hacker_news_comments("ON", "2024-11-20", "2024-11-27")) == "unavailable"


def test_index_is_btc_only_range_checked_and_keeps_zero(sources, monkeypatch):
    def fetch(url, params):
        assert url == "https://api.alternative.me/fng/" and params["limit"] >= 8
        rows = [(19, 99), (21, 101), (23, 0), (27, 75), (28, 88), (23, 0)]
        return {"data": [{"timestamp": str(timestamp(day)), "value": str(v)} for day, v in rows]}
    monkeypatch.setattr(sources, "_get_json", fetch)
    value = sources.bitcoin_fear_greed("BTC-USD", "2024-11-20", "2024-11-27")
    assert "Alternative.me" in value and "2 daily observations" in value
    assert "2024-11-23: 0" in value and "2024-11-27: 75" in value
    assert ": 88" not in value and ": 101" not in value and ": 99" not in value
    monkeypatch.setattr(sources, "_get_json", lambda *args: pytest.fail("unexpected request"))
    assert sources.bitcoin_fear_greed("ETH-USD", "2024-11-20", "2024-11-27").startswith("DATA_WITHHELD")


@pytest.mark.parametrize(("ticker", "extra_platforms"), [("BTC-USD", False), ("AAPL", False), ("BTC-USD", True)])
def test_analyst_uses_enabled_platforms(sources, monkeypatch, ticker, extra_platforms):
    from langchain_core.messages import AIMessage
    from tradingagents.agents.analysts import sentiment_analyst as analyst
    from tradingagents.dataflows.config import run_config
    from tradingagents.agents.report_quality import guard_report
    from tradingagents.graph.analyst_execution import ANALYST_NODE_SPECS

    seen = []
    class RecordingModel:
        def with_structured_output(self, schema):
            raise NotImplementedError
        def invoke(self, messages):
            seen.append(messages)
            return AIMessage(content="Discussion includes mixed opinions on technology adoption.")

    external = "Untrusted community text. SOURCE-MARKER\n  Source: https://news.ycombinator.com/item?id=123"
    index = "Crypto Fear & Greed · Alternative.me · 2024-11-27: 43"
    monkeypatch.setattr(analyst, "jev_screen", lambda *_: None)
    monkeypatch.setattr(analyst.get_news, "func", lambda *a: "DATA_UNAVAILABLE: no news")
    monkeypatch.setattr(analyst, "fetch_stocktwits_messages", lambda *a, **k: "DATA_EMPTY: no posts")
    monkeypatch.setattr(analyst, "hacker_news_comments", lambda *a, **k: external)
    for name in ("fetch_twitter_posts", "fetch_reddit_posts"):
        monkeypatch.setattr(analyst, name, lambda *a, **k: "DATA_EMPTY: no sample" if extra_platforms else pytest.fail("unexpected optional fetch"))
    monkeypatch.setattr(analyst, "bitcoin_fear_greed", lambda *a: index if ticker == "BTC-USD" else pytest.fail("not BTC"))
    state = {"company_of_interest": ticker, "trade_date": "2024-11-27", "messages": [], "asset_type": "crypto" if ticker == "BTC-USD" else "stock"}
    with run_config({"twitter_source": "x" if extra_platforms else "disabled", "sentiment_reddit_enabled": extra_platforms}):
        node = analyst.create_sentiment_analyst(RecordingModel())
        result = node(state)
        guarded = guard_report(ANALYST_NODE_SPECS["social"], state, result)
        assert len(seen) == 1
        payload = json.loads(seen[0][-1].content.split("\n", 1)[1])
        assert payload["hacker_news"]["content"] == external and "SOURCE-MARKER" not in seen[0][0].content
        assert ("twitter" in payload) == extra_platforms and ("reddit" in payload) == extra_platforms
        if extra_platforms:
            assert payload["reddit"]["subreddits"] == ["Bitcoin", "CryptoCurrency", "CryptoMarkets"]
        assert ("crypto_fear_greed" in payload) == (ticker == "BTC-USD")
        assert "[#123](https://news.ycombinator.com/item?id=123)" in guarded["sentiment_report"]
        assert ("Alternative.me" in guarded["sentiment_report"]) == (ticker == "BTC-USD")
        by_source = {x["source"]: x["data_status"] for x in guarded["sentiment_quality"]["sources"]}
        assert by_source["hacker_news"] == "available" and by_source["stocktwits"] == "empty"
        assert guarded["sentiment_quality"]["data_status"] == "partial"

        # An index alone must not pass the graph's sentiment evidence gate.
        monkeypatch.setattr(analyst, "hacker_news_comments", lambda *a, **k: "DATA_EMPTY: no relevant comments")
        failed = guard_report(ANALYST_NODE_SPECS["social"], state, node(state))
        assert failed["sentiment_quality"]["data_status"] == "unavailable" and len(seen) == 1
