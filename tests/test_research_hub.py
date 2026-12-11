"""Public Research Hub contracts with real account sessions and disposable SQLite."""

import asyncio
import time
from concurrent.futures import ThreadPoolExecutor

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
from risk_dashboard.modules.learning.research import credentials, sources, store, worker
from risk_dashboard.platform.database import clear_db_path_cache, open_db

BASE = "/api/v1/public/learning/research/papers"


@pytest.fixture()
def api(tmp_path, monkeypatch):
    monkeypatch.setenv("RISK_DASHBOARD_DB_PATH", str(tmp_path / "test.sqlite"))
    monkeypatch.setenv("RESEARCH_KEYS_MASTER_FILE", str(tmp_path / "master.key"))
    credentials.initialize_master()
    clear_db_path_cache()
    app = FastAPI()
    app.include_router(router, prefix="/api/v1/public")
    create = RegisterAccount(SqliteAccountRepository(), SqliteAccountSessionRepository())
    auth = []
    for name in ("alice", "bob"):
        account, session = create.execute(
            name=name, email=f"{name}@research.test", password="research-test-password"
        )
        credentials.save(account.account_id, "openai", ("fixture-personal-key-" + name).encode())
        auth.append((account.account_id, {"Authorization": "Bearer " + session.session_id}))
    with TestClient(app) as client:
        yield client, *auth
    clear_db_path_cache()


@pytest.mark.parametrize(
    "value,expected",
    [
        ("https://arxiv.org/abs/2612.08089v1", "arxiv:2612.08089v1"),
        ("https://arxiv.org/pdf/1706.03762.pdf", "arxiv:1706.03762"),
        ("https://doi.org/10.48550/arXiv.1706.03762", "arxiv:1706.03762"),
        ("https://doi.org/10.21105/joss.00024", "doi:10.21105/joss.00024"),
        ("math/0301001", "arxiv:math/0301001"),
    ],
)
def test_source_contract(value, expected):
    assert sources.normalize(value) == expected


def test_private_lifecycle(api):
    client, (owner, a), (_, b) = api
    assert client.get(BASE).status_code == 401

    def add():
        return client.post(BASE + "/import", headers=a, json={"source": "1706.03762"})

    job = add().json()
    assert job["status"] == "queued" and add().json()["id"] == job["id"]
    path = BASE + "/" + job["id"]
    assert client.get(BASE, headers=b).json() == []
    assert client.get(path, headers=b).status_code == 404
    assert client.delete(path, headers=b).status_code == 404
    assert client.post(path + "/retry", headers=a).status_code == 409
    ticket = store.claim()
    assert client.post(path + "/cancel", headers=a).json()["status"] == "cancelled"
    with pytest.raises(store.LostClaim):
        store.finish(ticket, b"unused", 1, 1, "pdf", [], {})
    assert client.post(path + "/retry", headers=a).json()["attempt"] == 2
    assert len(client.get(BASE, headers=a).json()) == 1
    assert client.delete(path, headers=a).status_code == 204
    assert client.get(path, headers=a).status_code == 404


def test_upload_validation_and_concurrent_dedup(api):
    client, (owner, headers), _ = api
    path = BASE + "/upload?title=paper.pdf"
    assert client.post(path, headers=headers, content=b"hello").status_code == 415
    assert (
        client.post(
            path, headers={**headers, "Content-Type": "application/pdf"}, content=b"hello"
        ).status_code
        == 422
    )
    assert (
        client.post(
            BASE + "/import", headers=headers, json={"source": "https://example.com/private"}
        ).status_code
        == 422
    )
    with ThreadPoolExecutor(max_workers=3) as pool:
        ids = list(
            pool.map(
                lambda _: store.create(owner, "upload", "Test", "vi", b"%PDF-test")["id"], range(3)
            )
        )
    assert len(set(ids)) == 1
    assert (
        client.get(BASE + "/" + ids[0] + "/files/original.pdf", headers=headers).status_code == 404
    )


def test_lease_recovery_keeps_draft_and_source(api):
    _, (owner, _), _ = api
    pid = store.create(owner, "upload", "Paper", "vi", b"%PDF-sample")["id"]
    job = store.claim()
    answer = {"s0001": {"id": "s0001", "sheet": "01", "translation": "Lợi suất"}}
    store.checkpoint(job, "manifest", answer, 31, 8, None)
    with open_db() as db:
        db.execute("UPDATE research_papers SET lease_until=? WHERE id=?", (time.time() - 60, pid))
    assert store.claim() is None
    assert store.get(owner, pid)["status"] == "failed"
    store.action(owner, pid, "retry")
    replacement = store.claim()
    assert store.inputs(replacement) == (b"%PDF-sample", None)
    assert store.draft(replacement, "manifest") == answer
    assert not store.draft(replacement, "other")
    with pytest.raises(store.LostClaim):
        store.update(job, status="completed")


def test_unsupported_source_rejected_before_fetch(api):
    client, (_, auth), _ = api
    for text in [
        "file:///etc/hosts",
        "http://127.0.0.1",
        "https://arxiv.org.example.org/abs/1706.03762",
        "10.1000/unavailable",
    ]:
        assert client.post(BASE + "/import", headers=auth, json={"source": text}).status_code == 422


def test_real_sandbox_rejects_textless_pdf(api):
    import shutil
    import subprocess

    if (
        not shutil.which("docker")
        or subprocess.run(
            ["docker", "image", "inspect", "docker.io/library/northstar-rosettex:1.0.10"],
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
        ).returncode
    ):
        pytest.skip("Requires the Rosettex runtime image")
    from io import BytesIO

    import pypdfium2 as pdfium

    doc = pdfium.PdfDocument.new()
    doc.new_page(300, 400)
    data = BytesIO()
    doc.save(data)
    doc.close()
    client, (_, auth), _ = api
    response = client.post(
        BASE + "/upload?title=scan.pdf",
        headers={**auth, "Content-Type": "application/pdf"},
        content=data.getvalue(),
    )
    assert response.status_code == 202
    asyncio.run(worker.execute(store.claim()))
    job = client.get(BASE + "/" + response.json()["id"], headers=auth).json()
    assert job["status"] == "failed" and "lớp văn bản" in job["error"]
    assert not job["input_tokens"]


def test_completed_copy_reuse_scoped_to_owner_language_and_content(api):
    _, (owner, _), (other, _) = api
    data = b"%PDF-storage-contract"
    store.create(owner, "upload", "First", "vi", data)
    job = store.claim()
    assert store.save_inputs(job, data, None, "First", {}) is None
    store.finish(job, b"result", 2, 2, "pdf", [], {"segments": 3, "checked": True})
    for person, language, tex, expected in [
        (owner, "vi", None, True),
        (other, "vi", None, False),
        (owner, "fr", None, False),
        (owner, "vi", b"different source", False),
    ]:
        # Distinct source keys test dedup after downloading identical PDF bytes.
        new = store.create(person, f"arxiv:{language}:{bool(tex)}", "Source", language)
        ticket = store.claim()
        reused = store.save_inputs(ticket, data, tex, "Source", {})
        assert bool(reused) == expected
        store.action(person, new["id"], "delete")


def test_redirect_revalidated_before_next_request(monkeypatch):
    import httpx

    called = []

    def transport(req):
        called.append(req.url.host)
        assert req.headers["Host"] == "arxiv.org"
        assert req.extensions["sni_hostname"] == "arxiv.org"
        return httpx.Response(302, headers={"Location": "https://unlisted.example/document.pdf"})

    monkeypatch.setattr(sources, "public_addresses", lambda host: ["93.184.216.34"])

    async def run():
        async with httpx.AsyncClient(transport=httpx.MockTransport(transport)) as client:
            with pytest.raises(ValueError, match="chuyển hướng"):
                await sources.download(client, "https://arxiv.org/pdf/1706.03762")

    asyncio.run(run())
    assert called == ["93.184.216.34"]


KEYS = "/api/v1/public/learning/research/keys"


def test_key_vault_scope_rotation_and_redaction(api, monkeypatch):
    client, (alice, auth), (bob, other) = api
    secret = b"fixture-only-A-no-actual-provider-key"
    headers = {**auth, "Content-Type": "application/octet-stream"}
    assert client.get(KEYS).status_code == 401
    assert client.put(KEYS + "/gemini", headers=headers, content=secret).status_code == 204
    assert credentials.resolve(alice, "gemini") == secret.decode()
    listing = client.get(KEYS, headers=auth)
    assert listing.headers["cache-control"] == "private, no-store"
    assert b"fixture-only" not in listing.content
    assert all(set(r) == {"id", "label", "configured", "active"} for r in listing.json())
    assert not next(r for r in client.get(KEYS, headers=other).json() if r["id"] == "gemini")[
        "configured"
    ]
    replacement = secret + b"-rotated"
    assert client.put(KEYS + "/gemini", headers=headers, content=replacement).status_code == 204
    assert not any(row["active"] for row in listing.json())
    assert client.put(KEYS + "/active/gemini", headers=auth).status_code == 204
    assert (
        credentials.active_provider(alice) == "gemini"
        and credentials.active_provider(bob) == "local"
    )
    job = client.post(
        BASE + "/import", headers=auth, json={"source": "1706.03762", "provider": "gemini"}
    )
    assert job.status_code == 202 and job.json()["billing_provider"] == "gemini"
    with open_db() as db:
        sealed = db.execute(
            "SELECT sealed_key FROM research_provider_keys WHERE owner=? AND provider='gemini'",
            (alice,),
        ).fetchone()[0]
        assert secret not in sealed
        db.execute("INSERT INTO research_provider_keys VALUES(?,?,?)", (bob, "gemini", sealed))
        config = db.execute(
            "SELECT config FROM research_papers WHERE id=?", (job.json()["id"],)
        ).fetchone()[0]
        assert secret.decode() not in config
    with pytest.raises(credentials.KeyUnavailable):
        credentials.resolve(bob, "gemini")
    assert client.delete(KEYS + "/gemini", headers=other).status_code == 204
    assert credentials.resolve(alice, "gemini") == replacement.decode()
    assert client.delete(KEYS + "/gemini", headers=auth).status_code == 204
    monkeypatch.setenv("GEMINI_API_KEY", "fixture-only-server-default")
    denied = client.post(
        BASE + "/import", headers=auth, json={"source": "1706.03762", "provider": "gemini"}
    )
    assert denied.status_code == 409
    ticket = store.claim()
    asyncio.run(worker.execute(ticket))
    assert store.get(alice, ticket["id"])["status"] == "failed"
    restarted = client.post(BASE + "/" + ticket["id"] + "/retry", headers=auth)
    assert restarted.status_code == 200 and restarted.json()["billing_provider"] == "local"
    bad = client.put(KEYS + "/openai", headers=headers, content=secret + b" invalid")
    assert bad.status_code == 422 and secret not in bad.content


@pytest.mark.parametrize("provider", ["openai", "gemini", "anthropic"])
def test_personal_provider_transport(api, provider, monkeypatch):
    import json

    import httpx

    from risk_dashboard.modules.learning.research import translation
    from risk_dashboard.modules.learning.research.settings import configuration

    client, (alice, auth), (_, other) = api
    sent = b"fixture-only-personal-key-to-test"
    client.put(
        KEYS + "/" + provider,
        headers={**auth, "Content-Type": "application/octet-stream"},
        content=sent,
    )
    client.put(
        KEYS + "/" + provider,
        headers={**other, "Content-Type": "application/octet-stream"},
        content=sent + b"-other",
    )
    monkeypatch.setenv("OPENAI_API_KEY", "fixture-only-server-default")
    assert client.put(KEYS + "/active/" + provider, headers=auth).status_code == 204
    expected = {
        "openai": ("api.openai.com", "authorization", "Bearer " + sent.decode()),
        "gemini": ("generativelanguage.googleapis.com", "x-goog-api-key", sent.decode()),
        "anthropic": ("api.anthropic.com", "x-api-key", sent.decode()),
    }[provider]

    def transport(req):
        host, header, key = expected
        assert req.url.host == host and req.headers[header] == key
        assert sent not in req.content and sent.decode() not in str(req.url)
        answer = '{"s1":"Lợi suất"}'
        bodies = {
            "openai": {
                "choices": [{"message": {"content": answer}}],
                "usage": {"prompt_tokens": 20, "completion_tokens": 8},
            },
            "gemini": {
                "candidates": [{"content": {"parts": [{"text": answer}]}}],
                "usageMetadata": {"promptTokenCount": 20, "candidatesTokenCount": 8},
            },
            "anthropic": {
                "content": [{"type": "text", "text": answer}],
                "usage": {"input_tokens": 20, "output_tokens": 8},
            },
        }
        return httpx.Response(200, json=bodies[provider])

    async def run():
        async with httpx.AsyncClient(transport=httpx.MockTransport(transport)) as http:
            opts = json.loads(configuration("vi", provider))
            output, usage = await translation.translate(
                http, [{"id": "s1", "sheet": "01", "text": "Return"}], "vi", opts, owner=alice
            )
            assert output[0]["translation"] == "Lợi suất" and usage["prompt_tokens"] == 20
            client.delete(KEYS + "/" + provider, headers=auth)
            with pytest.raises(credentials.KeyUnavailable):
                await translation.translate(
                    http, [{"id": "s1", "sheet": "01", "text": "Return"}], "vi", opts, owner=alice
                )

    asyncio.run(run())


def test_legacy_job_retries_with_current_local_route(api):
    client, (owner, auth), _ = api
    id = store.create(owner, "arxiv:1706.03762", "Paper", "vi")["id"]
    with open_db() as db:
        db.execute("UPDATE research_papers SET billing_provider=NULL WHERE id=?", (id,))
    asyncio.run(worker.execute(store.claim()))
    assert store.get(owner, id)["status"] == "failed"
    changed = client.post(f"{BASE}/{id}/retry", headers=auth)
    assert changed.status_code == 200 and changed.json()["billing_provider"] == "local"


def test_missing_master_never_writes_a_plaintext_key(api, monkeypatch, tmp_path):
    client, _, (_, auth) = api
    monkeypatch.setenv("RESEARCH_KEYS_MASTER_FILE", str(tmp_path / "absent"))
    sample = b"fixture-test-placeholder-credential"
    res = client.put(
        KEYS + "/anthropic",
        headers={**auth, "Content-Type": "application/octet-stream"},
        content=sample,
    )
    assert res.status_code == 503 and sample not in res.content
    assert not next(p for p in client.get(KEYS, headers=auth).json() if p["id"] == "anthropic")[
        "configured"
    ]


def test_local_default_and_explicit_activation(api, monkeypatch):
    import json

    import httpx

    from risk_dashboard.modules.learning.research import providers
    from risk_dashboard.platform.ai_runtime.local_gateway import local_url

    client, (owner, a), (other, b) = api
    monkeypatch.setenv("NORTHSTAR_LOCAL_AI_TOKEN", "fixture-local-only")
    monkeypatch.setenv("OPENAI_API_KEY", "fixture-never-forward-server-cloud-key")
    monkeypatch.setenv("NORTHSTAR_LOCAL_AI_URL", "http://127.0.0.1:11500/v1")

    def selected(auth):
        return [p["id"] for p in client.get(KEYS, headers=auth).json() if p["active"]]

    assert selected(a) == selected(b) == []
    pid = client.post(BASE + "/import", headers=a, json={"source": "1706.03762"}).json()["id"]
    assert store.get(owner, pid)["billing_provider"] == "local"
    observed = []

    def handle(req):
        observed.append((req.url.host, req.headers.get("authorization")))
        return httpx.Response(
            200, json={"choices": [{"message": {"content": json.dumps({"s1": "Lãi"})}}]}
        )

    async def dispatch():
        route = credentials.active_provider(owner)
        async with httpx.AsyncClient(transport=httpx.MockTransport(handle)) as http:
            await providers.generate(
                http, route, credentials.execution_key(owner, route), "test", "text", "text"
            )

    asyncio.run(dispatch())
    assert client.put(KEYS + "/active/openai", headers=a).status_code == 204
    assert selected(a) == ["openai"] and selected(b) == []
    asyncio.run(dispatch())
    assert client.put(KEYS + "/active/local", headers=a).status_code == 204
    asyncio.run(dispatch())
    assert observed == [
        ("127.0.0.1", "Bearer fixture-local-only"),
        ("api.openai.com", "Bearer fixture-personal-key-alice"),
        ("127.0.0.1", "Bearer fixture-local-only"),
    ]
    monkeypatch.setenv("NORTHSTAR_LOCAL_AI_URL", "https://example.org/v1")
    with pytest.raises(ValueError):
        local_url()


def test_office_grant_routes_only_scoped_models_and_switches_off_paid_key(api, monkeypatch):
    import httpx

    from risk_dashboard.modules.pro_lab.application import office_model_bridge as bridge

    _, (owner, _), _ = api
    monkeypatch.setenv("NORTHSTAR_LOCAL_AI_URL", "http://127.0.0.1:11500/v1")
    monkeypatch.setenv("NORTHSTAR_LOCAL_AI_TOKEN", "fixture-relay-credential")
    monkeypatch.setenv("NORTHSTAR_LOCAL_AI_MODEL", "test-local")
    credentials.activate(owner, "openai")
    token = bridge.mint(owner, "openai", ["test-cloud"])
    output = []
    original_client = httpx.AsyncClient

    def up(req):
        import json

        output.append(
            (req.url.host, req.headers["authorization"], json.loads(req.content)["model"])
        )
        return httpx.Response(200, json={"choices": [{"message": {"content": "OK"}}]})

    monkeypatch.setattr(
        bridge.httpx,
        "AsyncClient",
        lambda **kwargs: original_client(transport=httpx.MockTransport(up), **kwargs),
    )
    app = FastAPI()
    app.include_router(bridge.router)
    headers = {"Authorization": "Bearer " + token}
    data = {"model": "test-cloud", "messages": [{"role": "user", "content": "OK"}]}
    url = "/llm/v1/chat/completions"
    with TestClient(app) as c:
        assert c.post(url, json=data).status_code == 401
        assert c.post(url, headers=headers, json={**data, "model": "unlisted"}).status_code == 422
        assert c.post(url, headers=headers, json=data).status_code == 200
        credentials.activate(owner, "local")
        assert c.post(url, headers=headers, json=data).status_code == 200
        bridge.revoke(token)
        assert c.post(url, headers=headers, json=data).status_code == 401
    assert output == [
        ("api.openai.com", "Bearer fixture-personal-key-alice", "test-cloud"),
        ("127.0.0.1", "Bearer fixture-relay-credential", "test-local"),
    ]


def test_catalog_handoff_resolves_verified_paper_and_keeps_account_ownership(api):
    client, (owner, auth), (_, other) = api
    listed = client.get("/api/v1/public/learning/catalog", params={"kind": "paper", "limit": 200}).json()
    entry = next(p for p in listed["items"] if p["translation_source"] == "10.21105/joss.00119")
    path = BASE + "/catalog/" + entry["paper_id"]
    preview = client.get(path, headers=auth)
    assert preview.status_code == 200 and preview.json()["title"] == entry["title"]
    assert client.get(BASE, headers=auth).json() == []
    first = client.post(path, headers=auth, json={"language": "vi"})
    assert first.status_code == 202
    j = first.json()
    assert j["title"] == entry["title"] and j["source"] == "doi:10.21105/joss.00119"
    assert j["metadata"]["authors"] == entry["authors"] and j["metadata"]["year"] == 2016
    assert client.post(path, headers=auth, json={}).json()["id"] == j["id"]
    assert client.post(BASE + "/import", headers=auth, json={"source": entry["url"]}).json()["id"] == j["id"]
    assert client.get(BASE, headers=other).json() == []
    claim = store.claim()
    store.save_inputs(claim, b"%PDF-bridge-fixture", None, entry["title"], {"doi": entry["translation_source"]})
    assert store.get(owner, j["id"])["metadata"]["catalog"]["id"] == entry["paper_id"]
    assert client.get(BASE + "/catalog/nonexistent", headers=auth).status_code == 404


def test_catalog_unsupported_source_uses_explicit_pdf_upload(api):
    client, (_, auth), _ = api
    with open_db() as db:
        db.execute("""INSERT INTO learning_papers(paper_id,source,external_id,title,url,fetched_at)
                      VALUES ('local-test','publisher','abc','Example article','https://example.org/article','2025-01-01')""")
    path = BASE + "/catalog/local-test"
    assert client.get(path, headers=auth).json()["translation_source"] is None
    assert client.post(path, headers=auth, json={}).status_code == 422
    r = client.post(BASE + "/upload?catalog_id=local-test&title=Uploaded.pdf",
                    headers={**auth, "Content-Type":"application/pdf"}, content=b"%PDF-test")
    assert r.status_code == 202
    job = r.json()
    assert job["source"] == "upload" and job["metadata"]["catalog"]["title"] == "Example article"


def test_public_fed_source_reads_publisher_link(monkeypatch):
    page = "https://www.federalreserve.gov/econres/feds/real-paper.htm"
    pdf = "https://www.federalreserve.gov/econres/feds/files/2026101pap.pdf"
    seen = []

    async def load(client, url, *limits):
        seen.append(url)
        if url == page:
            return f'<meta name="citation_title" content="Working paper"><meta name="citation_pdf_url" content="{pdf}">'.encode()
        assert url == pdf
        return b"%PDF-publisher"

    monkeypatch.setattr(sources, "download", load)
    original, tex, meta = asyncio.run(sources.fetch(sources.normalize(page)))
    assert original == b"%PDF-publisher" and tex is None
    assert seen == [page, pdf] and meta["title"] == "Working paper"


def test_optional_arxiv_tex_outage_keeps_fetched_public_pdf(monkeypatch):
    import httpx
    accessed = []

    async def fetch(client, url, *args):
        accessed.append(url)
        if '/src/' in url:
            raise httpx.ReadTimeout('test timeout')
        if '/pdf/' in url:
            return b'%PDF-known-content'
        return b'<meta name="citation_title" content="Example">'

    monkeypatch.setattr(sources, 'download', fetch)
    pdf, tex, metadata = asyncio.run(sources.fetch('arxiv:1706.03762v1'))
    assert pdf == b'%PDF-known-content' and tex is None
    assert 'PDF' in metadata['source_note'] and len(accessed) == 3


def test_joss_without_full_xml_uses_the_authentic_pdf(monkeypatch):
    import httpx

    async def fetch(client, url, *args):
        if url.endswith('.pdf'):
            return b'%PDF-JOSS'
        assert url.endswith('/joss.03066/10.21105.joss.03066.jats')
        raise httpx.HTTPStatusError('missing', request=httpx.Request('GET',url),
                                    response=httpx.Response(404))

    monkeypatch.setattr(sources, 'download', fetch)
    pdf, tex, meta = asyncio.run(sources.fetch('doi:10.21105/joss.03066'))
    assert pdf == b'%PDF-JOSS' and tex is None and meta['source_format'] == 'pdf'
