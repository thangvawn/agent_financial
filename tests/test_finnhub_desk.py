from __future__ import annotations

from risk_dashboard.modules.news_intelligence.application.finnhub_desk import get_finnhub_desk_snapshot


def test_finnhub_desk_disabled_without_api_key(monkeypatch):
    monkeypatch.delenv("FINNHUB_API_KEY", raising=False)
    out = get_finnhub_desk_snapshot(force=False)
    assert out["enabled"] is False
    assert out["reason"] == "missing_api_key"
    assert out["calendar"] is None
    assert out["quotes"] is None


def test_calendar_denied_safe_and_cached_per_window(monkeypatch):
    import httpx
    from risk_dashboard.modules.news_intelligence.application import finnhub_desk as desk

    monkeypatch.setenv("FINNHUB_API_KEY", "test-only")
    monkeypatch.setattr(desk, "_calendar_cache", {})
    calls = []

    def denied(*, key, days):
        calls.append(days)
        response = httpx.Response(403, request=httpx.Request("GET", "https://example.invalid"))
        raise httpx.HTTPStatusError("private provider diagnostics", request=response.request, response=response)

    monkeypatch.setattr(desk, "_fetch_calendar", denied)
    for days in (14, 14, 7):
        snapshot = desk.get_finnhub_desk_snapshot(calendar_days=days)
        assert "403" in snapshot["calendar_error"]
        assert "private" not in snapshot["calendar_error"]
        assert snapshot["calendar_updated_at"] is None
    assert calls == [14, 7]
