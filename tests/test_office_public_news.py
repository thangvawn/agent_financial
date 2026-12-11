"""Public press evidence passed from Northstar to an authenticated Office run."""

import json
from datetime import datetime
from types import SimpleNamespace

import httpx
import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

from risk_dashboard.modules.pro_lab.api import trading_office as office
from risk_dashboard.modules.pro_lab.application import office_news
from risk_dashboard.platform.database import open_db

DAY = "2025-06-15"
PUBLICATION = "2025-06-15T08:00:00+00:00"
SESSIONS = "/simulation/office/sessions"


@pytest.fixture
def press_db(tmp_path, monkeypatch):
    path = tmp_path / "press.sqlite"
    monkeypatch.setenv("NORTHSTAR_OFFICE_NEWS_DB", str(path))
    market = tmp_path / "data" / "vn_market"
    market.mkdir(parents=True)
    (market / "universe.json").write_text(
        json.dumps(
            {
                "tickers": [
                    {"symbol": "ABC", "name": "Công ty Cổ phần Công nghệ Sao Mai"},
                ]
            }
        ),
        encoding="utf-8",
    )
    monkeypatch.setattr(office_news, "project_root", lambda: tmp_path)
    return path


def article(db, slug, title, *, tags=(), published=PUBLICATION, fetched=PUBLICATION, url=None):
    # Keep the ingestion sort key valid even for a deliberately malformed source timestamp.
    sort_at = datetime.fromisoformat(published.replace("Z", "+00:00"))
    if sort_at.tzinfo is None:
        sort_at = datetime.fromisoformat(PUBLICATION)
    db.execute(
        """
        INSERT INTO news_articles (
            article_id, headline, summary, source, source_id, source_tier, source_flag,
            region, category, url, published_at, fetched_at, sort_ts, priority, sentiment,
            impact, tickers_json, language, threat_level, threat_confidence)
        VALUES (?, ?, '', 'Bản tin', 'news', 1, '', 'vn', 'market', ?, ?, ?, ?, 1,
                'neutral', 'low', ?, 'vi', 'low', 0)
    """,
        (
            slug,
            title,
            url or f"https://news.example/{slug}",
            published,
            fetched,
            int(sort_at.timestamp()),
            json.dumps(tags),
        ),
    )


def test_tagged_press_and_untagged_legal_name_belong_to_same_issuer(press_db):
    with open_db(press_db) as db:
        article(db, "tag", "Doanh thu quý II tăng", tags=["ABC"])
        article(db, "legal", "Công ty Cổ phần Công nghệ Sao Mai trả cổ tức")
        article(db, "wrong", "Một doanh nghiệp khác trả cổ tức", tags=["XYZ"])
        article(db, "ambiguous", "Learning the ABC of accounting")
    snapshot = office_news.public_news_snapshot("abc.vn", DAY)
    assert snapshot["ticker"] == "ABC.VN"
    assert {item["link"] for item in snapshot["articles"]} == {
        "https://news.example/tag",
        "https://news.example/legal",
    }


def test_subsidiary_only_excluded_even_when_tagged_and_parent_co_mention_retained(press_db):
    with open_db(press_db) as db:
        article(db, "subsidiary", "FPT Retail mở cửa hàng mới", tags=["FPT"])
        article(db, "vietnamese", "Chứng khoán FPT tăng vốn", tags=["FPT"])
        article(db, "both", "FPT Retail ký thỏa thuận với Tập đoàn FPT")
    articles = office_news.public_news_snapshot("FPT.VN", DAY)["articles"]
    assert [item["link"] for item in articles] == ["https://news.example/both"]


def test_both_publication_and_first_seen_must_be_known_by_end_of_utc_day(press_db):
    edge = "2025-06-16T06:59:59+07:00"
    cutoff = "2025-06-15T20:00:00-04:00"
    with open_db(press_db) as db:
        for slug, published, fetched in [
            ("old", "2025-05-15T23:59:59Z", PUBLICATION),
            ("first", "2025-05-16T00:00:00Z", PUBLICATION),
            ("last", edge, edge),
            ("late-publication", cutoff, edge),
            ("late-fetch", PUBLICATION, cutoff),
            ("naive-publication", "2025-06-15T09:00:00", PUBLICATION),
            ("naive-fetch", PUBLICATION, "2025-06-15T09:00:00"),
        ]:
            article(db, slug, slug, tags=["ABC"], published=published, fetched=fetched)
    snapshot = office_news.public_news_snapshot("ABC.VN", DAY)
    assert [item["title"] for item in snapshot["articles"]] == ["last", "first"]
    last = snapshot["articles"][0]
    assert last["published"] == last["known"] == "2025-06-15T23:59:59+00:00"


def test_url_fragments_refer_to_one_article(press_db):
    link = "https://news.example/dividend"
    with open_db(press_db) as db:
        article(db, "story", "Dividend", tags=["ABC"], url=link)
        article(db, "copy", "Dividend (continued)", tags=["ABC"], url=link + "#comment")
    articles = office_news.public_news_snapshot("ABC.VN", DAY)["articles"]
    assert [item["link"] for item in articles] == [link]


def test_missing_cache_returns_empty_and_does_not_create_file(press_db):
    assert not press_db.exists()
    assert office_news.public_news_snapshot("ABC.VN", DAY)["articles"] == []
    assert not press_db.exists()


@pytest.fixture
def office_run(press_db, monkeypatch):
    with open_db(press_db) as db:
        article(db, "press", "Public earnings release", tags=["ABC"])
        db.executemany(
            """
            INSERT INTO accounts (account_id, email, password_hash, password_salt, name,
                                  created_at, updated_at) VALUES (?, ?, '', '', ?, ?, ?)
        """,
            [
                (owner, f"{owner}@example.test", owner, PUBLICATION, PUBLICATION)
                for owner in ("alice", "bob")
            ],
        )
        db.executemany(
            "INSERT INTO saved_news VALUES (?, 'press', ?, ?)",
            [
                ("alice", "alice-private-note", PUBLICATION),
                ("bob", "bob-private-note", PUBLICATION),
            ],
        )

    forwarded = []

    def engine(request):
        forwarded.append((request.url.path, json.loads(request.content)))
        return httpx.Response(201, json={"id": "fixture-run"})

    async def models(owner, provider):
        return ["test-model"]

    monkeypatch.setattr(office.broker, "models_for", models)
    monkeypatch.setattr(office.broker, "open_db", lambda: open_db(press_db))
    app = FastAPI()
    app.include_router(office.router)
    account = SimpleNamespace(account_id="alice")
    app.dependency_overrides[office.resolve_principal] = lambda: account
    with TestClient(app) as client:
        engine_client = httpx.AsyncClient(
            transport=httpx.MockTransport(engine), base_url="http://office"
        )
        monkeypatch.setattr(office, "_get_office_client", lambda: engine_client)
        try:
            yield client, account, forwarded
        finally:
            client.portal.call(engine_client.aclose)


def run_request(analysts):
    return {
        "ticker": "ABC.VN",
        "date": DAY,
        "provider": "local",
        "quick_model": "test-model",
        "deep_model": "test-model",
        "analysts": analysts,
        "depth": 1,
        "language": "vi",
    }


def test_public_client_cannot_supply_its_own_news_snapshot(office_run):
    client, _, forwarded = office_run
    data = dict(run_request(["news"]), public_news={"articles": []})
    response = client.post(SESSIONS, json=data)
    assert response.status_code == 422
    assert any(error["loc"] == ["body", "public_news"] for error in response.json()["detail"])
    assert forwarded == []


def test_authenticated_runs_forward_only_public_news_into_their_own_rooms(office_run):
    client, account, forwarded = office_run
    for owner, analyst in [("alice", "news"), ("bob", "social")]:
        account.account_id = owner
        assert client.post(SESSIONS, json=run_request([analyst])).status_code == 201
        room, payload = forwarded[-1]
        assert room == f"/rooms/{office.room_id(owner)}/sessions"
        assert payload["public_news"]["articles"] == [
            {
                "title": "Public earnings release",
                "publisher": "Bản tin",
                "link": "https://news.example/press",
                "published": PUBLICATION,
                "known": PUBLICATION,
            }
        ]
        assert "private-note" not in json.dumps(payload)
    assert forwarded[0][0] != forwarded[1][0]
    assert client.post(SESSIONS, json=run_request(["market"])).status_code == 201
    assert "public_news" not in forwarded[-1][1]


def test_generated_ticker_tags_on_overseas_news_do_not_identify_vietnamese_listing(press_db):
    with open_db(press_db) as db:
        for code, title in [
            ("GTA", "GTA game release delayed"),
            ("IDC", "South African IDC issues debt"),
            ("FCC", "US FCC approves SpaceX spectrum"),
        ]:
            article(db, code, title, tags=[code])
        db.execute("UPDATE news_articles SET region = 'global'")
        article(db, "fx", "Tỷ giá USD tăng", tags=["USD"])
        article(db, "issuer", "FPT Corporation opens an office abroad")
        db.execute("UPDATE news_articles SET region = 'global' WHERE article_id = 'issuer'")
    for ticker in ("GTA.VN", "IDC.VN", "FCC.VN", "USD.VN"):
        assert not office_news.public_news_snapshot(ticker, DAY)["articles"]
    assert len(office_news.public_news_snapshot("FPT.VN", DAY)["articles"]) == 1


def test_historical_window_survives_repeat_fetch_but_excludes_a_later_revision(press_db):
    from xml.etree import ElementTree as ET

    from risk_dashboard.modules.news_intelligence.application.rss_producer import (
        DEFAULT_NEWS_SOURCES,
        NewsRssProducer,
    )
    from risk_dashboard.modules.news_intelligence.application.services import (
        NewsIntelligenceService,
    )

    feed = NewsRssProducer()
    service = NewsIntelligenceService(producer=feed)
    publisher = next(s for s in DEFAULT_NEWS_SOURCES if s.source_id == "cafef_stock")

    def ingest(published, fetched, title):
        xml = ET.fromstring(
            f"<feed><entry><title>{title}</title><link href='https://news.example/post'/>"
            f"<published>{published}</published></entry></feed>"
        )
        (row,) = feed._parse_items(root=xml, source=publisher, fetched_at=fetched)
        with open_db(press_db) as db:
            service._upsert_article(db, row)

    def snapshot():
        return office_news.public_news_snapshot("FPT.VN", DAY)["articles"]

    title = "Tập đoàn FPT công bố doanh thu"
    ingestion = "2025-06-15T11:00:00+00:00"
    later = "2025-06-16T11:00:00+00:00"
    iso = "2025-06-15T14:00:00.123+07:00"
    ingest(iso, ingestion, title)
    ingest(iso, later, title)
    (row,) = snapshot()
    assert row["known"] == ingestion and row["published"] == "2025-06-15T07:00:00.123000+00:00"
    ingest(iso, later, "Tập đoàn FPT điều chỉnh doanh thu")
    assert snapshot() == []
    ingest(iso, ingestion, title)
    assert snapshot() == []


@pytest.mark.parametrize(
    "tag", ["", "<pubDate>unavailable</pubDate>", "<updated>2025-06-15T08:00:00Z</updated>"]
)
def test_undated_or_update_only_press_is_visible_to_feed_but_excluded_from_office(press_db, tag):
    from xml.etree import ElementTree as ET

    from risk_dashboard.modules.news_intelligence.application.rss_producer import (
        DEFAULT_NEWS_SOURCES,
        NewsRssProducer,
    )
    from risk_dashboard.modules.news_intelligence.application.services import (
        NewsIntelligenceService,
    )

    feed = NewsRssProducer()
    publisher = next(s for s in DEFAULT_NEWS_SOURCES if s.source_id == "cafef_stock")
    xml = ET.fromstring(
        f"<feed><item><title>Tập đoàn FPT báo lãi</title><link>https://news.example/1</link>{tag}</item></feed>"
    )
    (row,) = feed._parse_items(root=xml, source=publisher, fetched_at=PUBLICATION)
    with open_db(press_db) as db:
        NewsIntelligenceService(producer=feed)._upsert_article(db, row)
        assert db.execute("SELECT count(*) FROM news_articles").fetchone()[0] == 1
    assert office_news.public_news_snapshot("FPT.VN", DAY)["articles"] == []
