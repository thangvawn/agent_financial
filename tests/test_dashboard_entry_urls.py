from types import SimpleNamespace

from fastapi.testclient import TestClient

from risk_dashboard.api.main import app
from risk_dashboard.modules.system_surface.api import public


def test_simulation_serves_canonical_built_module_urls(tmp_path, monkeypatch):
    html = '<script type="module" src="/assets/index-hash.js"></script><link rel="modulepreload" href="/assets/shared-hash.js">'
    (tmp_path / "index.html").write_text(html)
    monkeypatch.setattr(public, "get_settings", lambda: SimpleNamespace(frontend_dist=tmp_path))
    with TestClient(app) as client:
        response = client.get("/simulation-lab")
        assert response.status_code == 200
        assert response.text == html
