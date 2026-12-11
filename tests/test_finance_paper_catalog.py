"""Public catalog entry, pagination and publisher/aggregator reconciliation."""

import json
import re
from concurrent.futures import ThreadPoolExecutor

import pytest
from fastapi.testclient import TestClient

from risk_dashboard.api.main import app
from risk_dashboard.modules.learning.application import paper_catalog, paper_discovery
from risk_dashboard.modules.learning.research.sources import normalize
from risk_dashboard.platform.database import clear_db_path_cache, clear_migration_cache, open_db

CATALOG = "/api/v1/public/learning/catalog"


@pytest.fixture
def client(tmp_path, monkeypatch):
    for key in ("RISK_DASHBOARD_DB_PATH", "RISK_DASHBOARD_APP_STATE_DB", "RISK_DASHBOARD_SQLITE"):
        monkeypatch.setenv(key, str(tmp_path / "catalog.db"))
    clear_db_path_cache()
    clear_migration_cache()
    with open_db():
        pass
    yield TestClient(app)
    clear_db_path_cache()
    clear_migration_cache()


def page(client, **params):
    response = client.get(CATALOG, params={"kind": "paper", **params})
    assert response.status_code == 200, response.text
    return response.json()


def test_packaged_papers_persist_and_can_be_imported(client):
    with ThreadPoolExecutor(max_workers=2) as pool:
        first, second = list(pool.map(lambda _: page(client, limit=1), range(2)))
    assert first == second
    total = first["total"]
    assert total >= 2 and first["next_offset"] == 1
    papers = page(client, limit=200)["items"]
    assert all(item["authors"] and item["abstract"] and item["license"] for item in papers)
    assert {item["source"] for item in papers} == {"arxiv", "joss"}
    assert all(
        normalize(item["translation_source"]) == normalize(item["external_id"]) for item in papers
    )
    with open_db() as db:
        assert db.execute("SELECT COUNT(*) FROM learning_papers").fetchone()[0] == total
        assert (
            db.execute(
                "SELECT COUNT(DISTINCT identity_key) FROM learning_paper_sources"
            ).fetchone()[0]
            == total
        )


def test_existing_catalog_keeps_ids_metadata_and_visibility(client, monkeypatch):
    # Build the existing DB from the bundle's publisher links, independently of upsert.
    _, entries = paper_catalog._reading_list()
    original = next(row for row in entries if row["source"] == "arxiv")
    hidden = next(row for row in entries if row["source"] == "joss")
    legacy_url = re.sub(r"v\d+$", "", original["url"])
    with open_db() as db:
        db.executemany(
            """
            INSERT INTO learning_papers(paper_id,source,external_id,title,url,authors_json,
                       abstract,published_at,fetched_at,citation_count,is_active)
            VALUES (?, 'openalex', ?, ?, ?, '["Complete author list"]',
                    'Verified abstract', '2099-01-01', '2026-12-01', 17, ?)
        """,
            [
                ("legacy", "W1", "Existing edition", legacy_url, 1),
                ("zz-alias", "W3", "Second old index record", original["pdf_url"], 1),
                ("hidden", "W2", "Previously hidden", hidden["url"], 0),
                *(
                    (
                        "old" + str(i),
                        "OTHER" + str(i),
                        "Later paper",
                        f"https://example.test/{i}",
                        1,
                    )
                    for i in range(130)
                ),
            ],
        )
    first = page(client, limit=7)
    items = first["items"].copy()
    offset = first["next_offset"]
    while offset is not None:
        following = page(client, limit=35, offset=offset)
        items.extend(following["items"])
        offset = following["next_offset"]
    assert len({item["paper_id"] for item in items}) == len(items) == first["total"]
    assert all(item["curated"] for item in items[: len(entries) - 1])
    assert {item["paper_id"] for item in items if item["curated"]} >= {"legacy"}
    assert not {"hidden", "zz-alias"}.intersection(item["paper_id"] for item in items)
    old = next(item for item in items if item["paper_id"] == "legacy")
    assert (old["title"], old["authors"], old["abstract"], old["citation_count"]) == (
        "Existing edition",
        ["Complete author list"],
        "Verified abstract",
        17,
    )
    assert old["synopsis_vi"] == original["abstract"]
    assert old["translation_source"] == original["external_id"]
    assert page(client, topic=original["topics"][0])["total"] >= 1
    assert page(client, offset=first["total"] + 1)["items"] == []
    assert all(item["translation_source"] is None for item in items if not item["curated"])

    discover = paper_discovery.discover_and_store_papers

    def fetch(_url, _timeout):
        return json.dumps(
            {
                "results": [
                    {
                        "id": "W77",
                        "title": "Shorter metadata",
                        "doi": hidden["external_id"],
                        "primary_location": {"landing_page_url": "https://example.test/aggregator"},
                    },
                    {
                        "id": "W88",
                        "title": "Shorter metadata",
                        "best_oa_location": {"pdf_url": original["pdf_url"]},
                    },
                ]
            }
        )

    monkeypatch.setattr(
        paper_discovery,
        "discover_and_store_papers",
        lambda q, limit: discover(q, limit=limit, fetcher=fetch),
    )
    response = client.post(CATALOG + "/papers/discover", json={"query": "portfolio"})
    assert response.status_code == 200
    discovery = response.json()
    assert discovery["inserted"] == 0 and len(discovery["items"]) == 1
    assert discovery["items"][0]["paper_id"] == "legacy"
    assert discovery["items"][0]["translation_source"] == original["external_id"]
    with open_db() as db:
        assert (
            db.execute("SELECT is_active FROM learning_papers WHERE paper_id='hidden'").fetchone()[
                0
            ]
            == 0
        )


def test_crawler_versioned_source_keeps_read_and_translation_links_in_sync():
    from risk_dashboard.modules.learning.crawlers.paper_store import serialize_paper

    item = serialize_paper(
        dict(
            source="arxiv",
            external_id="2401.16985",
            url="https://arxiv.org/abs/2401.16985v1",
            pdf_url="https://arxiv.org/pdf/2401.16985v1",
            translation_source="2401.16985v2",
            authors_json="[]",
            topics_json="[]",
        )
    )
    assert normalize(item["url"]) == normalize(item["pdf_url"]) == "arxiv:2401.16985v2"
