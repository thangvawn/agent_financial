from types import SimpleNamespace

from fastapi import FastAPI
from fastapi.testclient import TestClient
import httpx

from risk_dashboard.modules.pro_lab.api import trading_office as office


def test_office_requires_northstar_login():
    app = FastAPI()
    app.include_router(office.router)
    with TestClient(app) as client:
        assert client.get("/simulation/office/sessions").status_code == 401


def test_bridge_is_account_scoped_and_direct_only(monkeypatch):
    app = FastAPI()
    app.include_router(office.router)
    app.dependency_overrides[office.resolve_principal] = lambda: SimpleNamespace(account_id="alice")
    seen = []

    def engine(request):
        seen.append(request.url.path)
        assert request.headers.get("authorization") is None
        return httpx.Response(200, json={"sessions": []})

    monkeypatch.setattr(office.httpx, "AsyncHTTPTransport", lambda **_: httpx.MockTransport(engine))
    with TestClient(app) as client:
        prefix = "/simulation/office"
        assert client.get(prefix+"/sessions").json() == {"sessions":[]}
        assert seen == [f"/rooms/{office.room_id('alice')}/sessions"]
        assert office.room_id("bob") != office.room_id("alice")
        assert client.get(prefix+"/models?provider=9router").status_code == 422
        assert client.post(prefix+"/recordings",json={}).status_code == 404
        assert client.post(prefix+"/sessions",json={"provider":"9router"}).status_code == 422
        assert len(seen) == 1
        assert client.delete(prefix+"/sessions/import-abc").status_code == 200
        assert seen[-1] == f"/rooms/{office.room_id('alice')}/sessions/import-abc"
        assert client.delete(prefix+"/sessions/invalid%20session").status_code == 404


def test_bridge_reports_unavailable_engine(monkeypatch):
    app = FastAPI()
    app.include_router(office.router)
    app.dependency_overrides[office.resolve_principal] = lambda: SimpleNamespace(account_id="alice")

    def offline(request):
        raise httpx.ConnectError("private local diagnostics",request=request)

    monkeypatch.setattr(office.httpx, "AsyncHTTPTransport", lambda **_: httpx.MockTransport(offline))
    with TestClient(app) as client:
        response=client.get("/simulation/office/bootstrap")
        assert response.status_code == 503
        assert "private" not in response.text
