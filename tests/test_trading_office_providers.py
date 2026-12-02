"""Exercise the catalog shipped in the Office wheel, using no provider network."""
from pathlib import Path

import pytest


@pytest.fixture
def catalog(monkeypatch):
    path = Path(__file__).resolve().parents[1] / "integrations/trading-office/packages"
    wheel, = path.glob("tradingagents-*.whl")
    monkeypatch.syspath_prepend(str(wheel))
    from tradingagents.office.models import ModelChoices
    for key in ("OPENAI_API_KEY", "GOOGLE_API_KEY", "ANTHROPIC_API_KEY", "DEEPSEEK_API_KEY"):
        monkeypatch.setenv(key, "fixture-" + key)
    return ModelChoices()


def test_catalogs_follow_provider_and_reject_cross_provider_selection(catalog, monkeypatch):
    import requests

    seen = []
    def get(url, *, headers, params, **kwargs):
        seen.append(url)
        if url == "https://generativelanguage.googleapis.com/v1beta/models":
            assert headers == {"x-goog-api-key": "fixture-GOOGLE_API_KEY"}
            if "pageToken" in params:
                assert params["pageToken"] == "next"
                body = {"models": [{"name": "models/gemini-2.5-pro", "supportedGenerationMethods": ["generateContent"]}]}
            else:
                body = {"models": [{"name": "models/gemini-2.5-flash-image", "supportedGenerationMethods": ["generateContent"]}], "nextPageToken": "next"}
        elif url == "https://api.anthropic.com/v1/models":
            assert headers == {"x-api-key": "fixture-ANTHROPIC_API_KEY", "anthropic-version": "2023-06-01"}
            more = "after_id" not in params
            name = "claude-sonnet-4-5" if more else "claude-opus-4-5"
            body = {"data": [{"id": name}], "has_more": more, "last_id": name}
        elif url == "https://api.deepseek.com/models":
            assert headers == {"Authorization": "Bearer fixture-DEEPSEEK_API_KEY"}
            body = {"data": [{"id": "deepseek-chat"}, {"id": "embeddings"}]}
        else:
            assert url == "https://api.openai.com/v1/models"
            assert headers == {"Authorization": "Bearer fixture-OPENAI_API_KEY"}
            ids = ("gpt-6-luna", "gpt-6-sol", "gpt-6-astra", "gpt-6.2-astra-healthcare",
                   "gpt-6.2-sol-healthcare", "gpt-6.2-astra-healthcare-2026-11-01",
                   "gpt-6.2-astra", "gpt-6.2-sol", "gpt-6.2", "gpt-5.6-luna", "gpt-6.1-sol",
                   "gpt-6-astra-healthcare", "gpt-6.20-sol", "gpt-4o-mini", "whisper-1")
            body = {"data": [{"id": name} for name in ids]}
        from types import SimpleNamespace
        return SimpleNamespace(status_code=200, json=lambda: body)

    monkeypatch.setattr(requests, "get", get)
    for provider, expected in {
        "openai": {"gpt-6-luna", "gpt-6-sol", "gpt-6-astra", "gpt-6.2-astra", "gpt-6.2-sol", "gpt-6.2"},
        "google": {"gemini-2.5-pro"},
        "anthropic": {"claude-opus-4-5", "claude-sonnet-4-5"}, "deepseek": {"deepseek-chat"},
    }.items():
        listing = catalog.get(provider)
        assert listing["provider"] == provider and not listing["warning"]
        assert listing["quick"] == listing["deep"]
        assert {row["id"] for row in listing["quick"]} == expected
    count = len(seen)
    assert catalog.get("google")["quick"][0]["id"] == "gemini-2.5-pro"
    assert len(seen) == count
    with pytest.raises(ValueError, match="nhà cung cấp"):
        catalog.validate_selection({"provider": "google", "quick_model": "gpt-4o-mini", "deep_model": "gemini-2.5-pro"})
    with pytest.raises(ValueError, match="nhà cung cấp"):
        catalog.validate_selection({"provider": "openai", "quick_model": "gpt-4o-mini", "deep_model": "gpt-6-astra"})
    catalog.validate_selection({"provider": "openai", "quick_model": "gpt-6-luna", "deep_model": "gpt-6.2-sol"})
    with pytest.raises(ValueError, match="nhà cung cấp"):
        catalog.validate_selection({"provider": "openai", "quick_model": "gpt-6-luna", "deep_model": "gpt-6.2-sol-healthcare"})
    monkeypatch.delenv("GOOGLE_API_KEY")
    assert not catalog.get("google")["deep"]
    assert "GOOGLE_API_KEY" in catalog.get("google")["warning"]
