"""Isolated tests for NotebookLM bridge, pypdfium2 search, and cached page AI assist."""

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

from risk_dashboard.app.bootstrap.app_factory import create_app  # noqa: F401
from risk_dashboard.modules.auth.application.services import RegisterAccount
from risk_dashboard.modules.auth.infrastructure.sqlite import (
    SqliteAccountRepository,
    SqliteAccountSessionRepository,
)
from risk_dashboard.modules.learning.api.public import router
from risk_dashboard.platform.database.config import clear_db_path_cache

BASE = "/api/v1/public/learning/library"


def _pdf_with_text() -> bytes:
    """Build a minimal valid 2-page PDF containing real searchable text streams."""
    s1 = b"BT /F1 12 Tf 36 360 Td (Page 1 Value Investing and Margin of Safety) Tj ET"
    s2 = b"BT /F1 12 Tf 36 360 Td (Page 2 Cash Flow Statement Free Cash Flow ROE) Tj ET"
    objects = [
        b"<< /Type /Catalog /Pages 2 0 R >>",
        b"<< /Type /Pages /Kids [3 0 R 4 0 R] /Count 2 >>",
        b"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 400 400] /Resources << /Font << /F1 5 0 R >> >> /Contents 6 0 R >>",
        b"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 400 400] /Resources << /Font << /F1 5 0 R >> >> /Contents 7 0 R >>",
        b"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
        f"<< /Length {len(s1)} >>\nstream\n".encode() + s1 + b"\nendstream",
        f"<< /Length {len(s2)} >>\nstream\n".encode() + s2 + b"\nendstream",
    ]
    body, offsets = b"%PDF-1.4\n", [0]
    for idx, obj in enumerate(objects, 1):
        offsets.append(len(body))
        body += f"{idx} 0 obj\n".encode() + obj + b"\nendobj\n"
    xref = len(body)
    body += f"xref\n0 {len(offsets)}\n0000000000 65535 f \n".encode()
    body += b"".join(f"{off:010d} 00000 n \n".encode() for off in offsets[1:])
    return body + f"trailer\n<< /Size {len(offsets)} /Root 1 0 R >>\nstartxref\n{xref}\n%%EOF\n".encode()


@pytest.fixture
def studio(tmp_path, monkeypatch):
    for key in ("RISK_DASHBOARD_DB_PATH", "RISK_DASHBOARD_APP_STATE_DB"):
        monkeypatch.setenv(key, str(tmp_path / "studio.db"))
    monkeypatch.delenv("OPENAI_API_KEY", raising=False)
    clear_db_path_cache()
    app = FastAPI()
    app.include_router(router, prefix="/api/v1/public")
    headers = []
    for suffix in ("a", "b"):
        _, session = RegisterAccount(
            accounts=SqliteAccountRepository(), sessions=SqliteAccountSessionRepository()
        ).execute(name=f"U {suffix}", email=f"{suffix}@nb.test", password="studio-test-password")
        headers.append({"Authorization": f"Bearer {session.session_id}"})
    with TestClient(app) as client:
        yield client, *headers
    clear_db_path_cache()


def _upload_sample(client, headers) -> str:
    res = client.post(
        BASE + "/uploads",
        headers=headers,
        data={"title": "Intelligent Value Book", "kind": "book"},
        files={"file": ("value.pdf", _pdf_with_text(), "application/pdf")},
    )
    assert res.status_code == 201
    return res.json()["id"]


def test_notebook_requires_auth_and_enforces_ownership(studio):
    client, h_a, h_b = studio
    item_id = _upload_sample(client, h_a)
    assert client.get(f"{BASE}/items/{item_id}/notebooklm").status_code == 401
    assert client.get(f"{BASE}/items/{item_id}/search?q=Margin").status_code == 401
    assert client.get(f"{BASE}/items/{item_id}/notebooklm", headers=h_b).status_code == 404
    assert client.get(f"{BASE}/items/{item_id}/search?q=Margin", headers=h_b).status_code == 404


def test_notebooklm_url_validation_and_persistence(studio):
    client, h_a, _ = studio
    item_id = _upload_sample(client, h_a)
    bad = client.put(f"{BASE}/items/{item_id}/notebooklm", headers=h_a, json={"notebooklm_url": "javascript:alert(1)"})
    assert bad.status_code == 422
    non_google = client.put(f"{BASE}/items/{item_id}/notebooklm", headers=h_a, json={"notebooklm_url": "https://evil.example/x"})
    assert non_google.status_code == 422
    ok = client.put(
        f"{BASE}/items/{item_id}/notebooklm",
        headers=h_a,
        json={"notebooklm_url": "https://notebooklm.google.com/notebook/abc-123"},
    )
    assert ok.status_code == 200
    assert ok.json()["notebooklm_url"] == "https://notebooklm.google.com/notebook/abc-123"
    listing = client.get(f"{BASE}/notebooklm-map", headers=h_a)
    assert listing.status_code == 200
    assert listing.json()["links"][item_id] == "https://notebooklm.google.com/notebook/abc-123"


def test_pdf_search_excerpt_and_cached_fallback_assist(studio):
    client, h_a, _ = studio
    item_id = _upload_sample(client, h_a)
    search = client.get(f"{BASE}/items/{item_id}/search?q=Free%20Cash%20Flow", headers=h_a)
    assert search.status_code == 200
    data = search.json()
    assert data["total_pages"] == 2
    assert [hit["page"] for hit in data["hits"]] == [2]
    assert "Cash Flow" in data["hits"][0]["snippet"]

    excerpt = client.get(f"{BASE}/items/{item_id}/excerpt?page=2&span=3", headers=h_a)
    assert excerpt.status_code == 200
    assert "## Trang 2" in excerpt.json()["markdown"]

    first = client.post(
        f"{BASE}/items/{item_id}/assist",
        headers=h_a,
        json={"mode": "summary", "page": 2, "span": 3},
    )
    assert first.status_code == 200
    assert first.json()["cached"] is False
    assert first.json()["provider"] == "extractive-local"
    assert "Trang 1-2" in first.json()["note_markdown"]

    second = client.post(
        f"{BASE}/items/{item_id}/assist",
        headers=h_a,
        json={"mode": "summary", "page": 2, "span": 3},
    )
    assert second.status_code == 200
    assert second.json()["cached"] is True

    export_res = client.get(f"{BASE}/items/{item_id}/export.md", headers=h_a)
    assert export_res.status_code == 200
    assert "attachment;" in export_res.headers.get("content-disposition", "")
    assert "## Trang 1" in export_res.text and "## Trang 2" in export_res.text
    assert client.get(f"{BASE}/items/{item_id}/export.md").status_code == 401

