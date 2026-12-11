"""Unit and API checks for Quant Copilot service & endpoint."""
from __future__ import annotations

import asyncio

from fastapi.testclient import TestClient

from risk_dashboard.api.main import app
from risk_dashboard.modules.agentic_core.application.quant_copilot_service import (
    compute_bar_snapshot,
    run_quant_copilot,
)


def _sample_bars(count: int = 35) -> list[dict[str, float]]:
    return [
        {
            "open": 46000 + i * 120,
            "high": 46500 + i * 120,
            "low": 45700 + i * 120,
            "close": 46300 + i * 120,
            "volume": 1200000 + i * 25000,
        }
        for i in range(count)
    ]


def test_compute_bar_snapshot_computes_rsi_and_bounds():
    snap = compute_bar_snapshot(_sample_bars())
    assert snap["count"] == 35
    assert snap["support"] == 46300.0
    assert snap["resistance"] > snap["support"]
    assert 0.0 <= snap["rsi14"] <= 100.0


def test_run_quant_copilot_fallback_strategy(monkeypatch):
    monkeypatch.delenv("OPENAI_API_KEY", raising=False)
    out = asyncio.run(
        run_quant_copilot(
            {
                "ticker": "FPT",
                "prompt": "Viết chiến lược RSI quá bán cho FPT",
                "action_type": "strategy",
                "bars": _sample_bars(),
            }
        )
    )
    assert out["source"] == "quant_engine"
    assert out["mode"] == "strategy"
    assert "params:" in out["suggested_dsl"]
    assert "detect:" in out["suggested_dsl"]
    assert "act:" in out["suggested_dsl"]


def test_quant_copilot_endpoint_requires_authentication():
    client = TestClient(app)
    res = client.post(
        "/api/v1/public/agentic/quant-copilot",
        json={"prompt": "Phân tích FPT", "ticker": "FPT"},
    )
    assert res.status_code == 401


def test_snapshot_rsi_needs_warmup_and_handles_flat_price():
    bars = [dict(open=100, high=100, low=100, close=100, volume=1000)] * 15
    assert compute_bar_snapshot(bars[:14])["rsi14"] is None
    assert compute_bar_snapshot(bars)["rsi14"] == 50


def test_chat_uses_server_key_even_with_research_routing(monkeypatch):
    import json

    import httpx

    from risk_dashboard.modules.learning.research import credentials

    monkeypatch.setenv("OPENAI_API_KEY", "fixture-server-chat-key")
    monkeypatch.setenv("OPENAI_MODEL", "fixture-chat-model")
    monkeypatch.setenv("NORTHSTAR_LOCAL_AI_TOKEN", "fixture-local-relay-key")
    monkeypatch.setattr(credentials, "active_provider", lambda owner: "gemini")
    observed = []
    real_client = httpx.AsyncClient

    def upstream(request):
        observed.append((str(request.url), request.headers["authorization"], json.loads(request.content)))
        content = json.dumps({"mode": "analysis", "answer": "Kết quả từ chatbot."})
        return httpx.Response(200, json={"choices": [{"message": {"content": content}}]})

    monkeypatch.setattr(httpx, "AsyncClient", lambda **kw: real_client(
        transport=httpx.MockTransport(upstream), **kw
    ))
    history = [{"role": "user", "content": "Giải thích RSI."}]
    request = {"ticker": "FPT", "prompt": "Phân tích tiếp.", "bars": _sample_bars()}
    reply = asyncio.run(run_quant_copilot(request, history=history))
    assert reply["source"] == "openai" and reply["model"] == "fixture-chat-model"
    [(url, auth, payload)] = observed
    assert url == "https://api.openai.com/v1/chat/completions"
    assert auth == "Bearer fixture-server-chat-key"
    assert payload["model"] == reply["model"] and payload["messages"][1] == history[0]

    monkeypatch.delenv("OPENAI_API_KEY")
    assert asyncio.run(run_quant_copilot(request))["source"] == "quant_engine"
    assert len(observed) == 1


RULE = "mua vào khi ema 20 cắt lên ema 50 và bán khi ema 50 cắt xuống ema 200"


def test_free_text_rule_survives_prior_rsi_history_and_missing_provider(monkeypatch):
    monkeypatch.delenv("OPENAI_API_KEY", raising=False)
    req = {"ticker": "FPT", "action_type": "analyze", "prompt": RULE, "bars": []}
    reply = asyncio.run(run_quant_copilot(req, history=[{"role": "assistant", "content": "RSI 14"}]))
    assert reply["mode"] == "strategy" and reply["source"] == "quant_engine"
    assert "ema20 crossover ema50" in reply["suggested_dsl"]
    assert "ema50 crossunder ema200" in reply["suggested_dsl"]
    assert not reply["suggested_order"]
    custom = asyncio.run(run_quant_copilot(dict(req, prompt=RULE + ", dừng lỗ 3%")))
    assert not custom.get("suggested_dsl") and not custom.get("suggested_order")


def test_model_explains_exact_rule_but_cannot_substitute_code_or_order(monkeypatch):
    import json
    import httpx

    monkeypatch.setenv("OPENAI_API_KEY", "test-env-chat-key")
    seen = []
    async def model(self, url, *, headers, json):
        assert headers["Authorization"] == "Bearer test-env-chat-key"
        seen.extend(json["messages"])
        return httpx.Response(200, json={"choices": [{"message": {"content":
            '{"answer":"Bấm chạy để xem kết quả mô phỏng.","mode":"strategy",'
            '"suggested_dsl":"wrong RSI strategy","suggested_order":{"side":"BUY"}}'}}]})
    monkeypatch.setattr(httpx.AsyncClient, "post", model)
    reply = asyncio.run(run_quant_copilot({"prompt": RULE, "action_type": "analyze", "bars": []},
                         history=[{"role": "assistant", "content": "previous rule"}]))
    payload = json.loads(seen[-1]["content"])
    assert payload["action_type"] == "strategy" and len(seen) == 2
    assert reply["source"] == "openai" and reply["mode"] == "strategy"
    assert reply["suggested_dsl"] == payload["compiled_strategy"]
    assert "ema50 crossunder ema200" in reply["suggested_dsl"] and not reply["suggested_order"]


def test_market_question_supplies_actual_crossover_and_never_attaches_strategy(monkeypatch):
    import json
    import httpx

    monkeypatch.setenv("OPENAI_API_KEY", "test-env-chat-key")
    seen = []
    async def model(self, url, *, headers, json):
        seen.append(json["messages"][-1]["content"])
        return httpx.Response(200,json={"choices":[{"message":{"content":
            '{"answer":"Giải thích từ snapshot.","mode":"analysis"}'}}]})
    monkeypatch.setattr(httpx.AsyncClient,"post",model)
    reply = asyncio.run(run_quant_copilot({"prompt":"EMA50 đã cắt xuống EMA200 chưa?",
                                         "bars":_sample_bars(230)}))
    data = json.loads(seen[0])
    assert data["action_type"] == "analyze" and "compiled_strategy" not in data
    assert data["snapshot"]["ema"]["pairs"] == [{"fast":50,"slow":200,"relation":"above","cross":"none"}]
    assert not reply["suggested_dsl"] and not reply["suggested_order"]
