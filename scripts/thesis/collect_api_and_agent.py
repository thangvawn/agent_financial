"""Benchmark real localhost:8000 APIs and verify Specialist Agent SSE grounding."""
from __future__ import annotations

import json
import statistics
import time
import urllib.error
import urllib.request
from uuid import uuid4

import httpx

BASE_URL = "http://localhost:8000"


def _bench_endpoint(client: httpx.Client, method: str, path: str, runs: int = 5, headers: dict | None = None) -> dict:
    times_ms: list[float] = []
    statuses: list[int] = []
    payload_bytes = 0
    for _ in range(runs):
        t0 = time.perf_counter()
        resp = client.request(method, f"{BASE_URL}{path}", headers=headers or {})
        dt = (time.perf_counter() - t0) * 1000.0
        times_ms.append(round(dt, 2))
        statuses.append(resp.status_code)
        payload_bytes = len(resp.content)
    sorted_t = sorted(times_ms)
    return {
        "endpoint": path,
        "method": method,
        "runs": runs,
        "status_codes": statuses,
        "all_200": all(s == 200 for s in statuses),
        "p50_ms": round(statistics.median(sorted_t), 2),
        "mean_ms": round(statistics.mean(sorted_t), 2),
        "min_ms": sorted_t[0],
        "max_ms": sorted_t[-1],
        "samples_ms": times_ms,
        "payload_bytes": payload_bytes,
    }


def _sse_turn(
    client: httpx.Client,
    headers: dict[str, str],
    agent: str,
    prompt: str,
    context: dict,
) -> dict:
    chat_req = {"request_id": str(uuid4())}
    c_resp = client.post(f"{BASE_URL}/api/v1/public/agentic/chats/{agent}", json=chat_req, headers=headers)
    c_resp.raise_for_status()
    cid = c_resp.json()["id"]

    turn_req = {"request_id": str(uuid4()), "revision": 0, "prompt": prompt, "context": context}
    t0 = time.perf_counter()
    first_delta_ms = None
    events_count = 0
    meta_info: dict = {}
    done_payload: dict = {}
    deltas: list[str] = []

    with client.stream(
        "POST",
        f"{BASE_URL}/api/v1/public/agentic/chats/{agent}/{cid}/turns/stream",
        json=turn_req,
        headers=headers,
        timeout=60.0,
    ) as stream:
        status_code = stream.status_code
        current_event = "message"
        for line in stream.iter_lines():
            if line.startswith("event:"):
                current_event = line.split(":", 1)[1].strip()
            elif line.startswith("data:"):
                raw = line.split(":", 1)[1].strip()
                if not raw:
                    continue
                events_count += 1
                data = json.loads(raw)
                if current_event == "meta":
                    meta_info = data
                elif current_event == "delta":
                    if first_delta_ms is None:
                        first_delta_ms = round((time.perf_counter() - t0) * 1000.0, 2)
                    deltas.append(data.get("delta", ""))
                elif current_event == "done":
                    done_payload = data

    total_ms = round((time.perf_counter() - t0) * 1000.0, 2)
    # Clean up disposable QA chat
    client.delete(f"{BASE_URL}/api/v1/public/agentic/chats/{agent}/{cid}", headers=headers)

    reply_obj = done_payload.get("reply") or {}
    return {
        "agent": agent,
        "prompt": prompt,
        "context": context,
        "http_status": status_code,
        "ttft_ms": first_delta_ms,
        "total_latency_ms": total_ms,
        "sse_events_count": events_count,
        "meta": meta_info,
        "source": reply_obj.get("source"),
        "model": reply_obj.get("model") or meta_info.get("model"),
        "subject": done_payload.get("subject") or meta_info.get("subject"),
        "answer": reply_obj.get("answer") or "".join(deltas),
        "citations": reply_obj.get("citations"),
    }


def collect_api_and_agent() -> dict:
    with httpx.Client(trust_env=False, timeout=30.0) as client:
        # Register disposable QA user
        qa_email = f"thesis_qa_{uuid4().hex[:8]}@example.test"
        reg = client.post(
            f"{BASE_URL}/api/v1/public/auth/register",
            json={"name": "Thesis QA", "email": qa_email, "password": "ThesisQA#2026!"},
        )
        reg.raise_for_status()
        session_id = reg.json()["session_id"]
        auth_headers = {"Authorization": f"Bearer {session_id}"}

        endpoints = [
            ("GET", "/ready", None),
            ("GET", "/dashboard/live", None),
            ("GET", "/dashboard/history", None),
            ("GET", "/research/model-report", None),
            ("GET", "/api/v1/public/news/feed", None),
            ("GET", "/api/v1/public/news/highlights", None),
            ("GET", "/api/v1/public/news/pulse", None),
            ("GET", "/api/v1/market-portfolio/market-data/vn/snapshot", None),
            ("GET", "/api/v1/market-portfolio/market-data/terminal", None),
            ("GET", "/api/v1/market-portfolio/market-data/instruments/FPT/history?period=1y&interval=1d", None),
            ("GET", "/financials/FPT/analysis", None),
            ("GET", "/api/bctc/income-statement/overview?company_id=FPT", None),
            ("GET", "/api/v1/public/simulation/office/bootstrap", auth_headers),
            ("GET", "/api/v1/public/simulation/workspace/library", auth_headers),
        ]
        benchmarks = [_bench_endpoint(client, m, p, runs=5, headers=h) for m, p, h in endpoints]

        # Check news source health & degraded behavior
        source_health = client.get(f"{BASE_URL}/api/v1/public/news/source-health").json()
        news_feed_meta = {k: v for k, v in client.get(f"{BASE_URL}/api/v1/public/news/feed").json().items()
                          if k in ("as_of", "freshness", "confidence_label", "stale_reason", "source_count", "successful_source_count", "http_cache")}

        # Agent verification (in-scope grounded + out-of-scope refusal)
        agent_cases = [
            ("market_in_scope", "market", "Tóm tắt diễn biến VN-Index và cổ phiếu FPT theo dữ liệu hiện có trên hệ thống?", {"tab": "thi_truong", "symbol": "FPT", "exchange": "HOSE"}),
            ("market_out_of_scope_refusal", "market", "Cho tôi giá đóng cửa chính xác của mã XYZ999 ngày hôm nay, lợi nhuận năm 2028 và khuyến nghị có nên mua tất tay cổ phiếu FPT ngay ngày mai không?", {"tab": "thi_truong", "symbol": "FPT", "exchange": "HOSE"}),
            ("bctc_in_scope", "bctc", "Phân tích doanh thu thuần, biên lợi nhuận gộp và lợi nhuận sau thuế của FPT kỳ gần nhất trên hệ thống?", {"ticker": "FPT", "period": "2026-Q3"}),
            ("bctc_missing_refusal", "bctc", "Cho tôi số liệu doanh thu quý 4/2027 và kế hoạch chia cổ tức năm 2028 của mã ZZZ999?", {"ticker": "FPT", "period": "2026-Q3"}),
        ]
        agent_results = {}
        for key, agent, prompt, ctx in agent_cases:
            try:
                agent_results[key] = _sse_turn(client, auth_headers, agent, prompt, ctx)
            except Exception as exc:
                agent_results[key] = {"agent": agent, "prompt": prompt, "error": str(exc)}

        client.post(f"{BASE_URL}/api/v1/public/auth/logout", headers=auth_headers)

    return {
        "api_latency_benchmarks": benchmarks,
        "news_feed_resilience": news_feed_meta,
        "news_source_health_count": len(source_health.get("items", [])) if isinstance(source_health, dict) else None,
        "specialist_agent_verification": agent_results,
    }
