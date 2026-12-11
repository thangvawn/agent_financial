"""StockTwits failures must survive the same observation path the analyst uses."""
from io import BytesIO
import json
from pathlib import Path
from urllib.error import HTTPError, URLError

import pytest


@pytest.fixture
def observe(monkeypatch):
    wheel, = (Path(__file__).resolve().parents[1] / "packages").glob("*.whl")
    monkeypatch.syspath_prepend(str(wheel))
    from tradingagents.agents.source_tracking import fetch_observed
    from tradingagents.dataflows.vendors import stocktwits

    def request(result, **window):
        def open_stream(req, timeout):
            assert req.full_url == "https://api.stocktwits.com/api/2/streams/symbol/FPT.VN.json"
            if isinstance(result, Exception):
                raise result
            return BytesIO(result)

        monkeypatch.setattr(stocktwits, "urlopen", open_stream)
        return fetch_observed("social", "stocktwits", {"ticker": "FPT.VN", **window},
                              lambda: stocktwits.fetch_stocktwits_messages("FPT.VN", **window))

    return request


def http_failure(status, body):
    return HTTPError("https://provider.invalid/?token=PRIVATE", status, "PRIVATE",
                     {"Authorization": "PRIVATE"}, BytesIO(body))


def test_symbol_not_found_requires_provider_confirmation(observe, caplog):
    payload = json.dumps({"errors": [{"message": "Symbol not found"}], "detail": "PRIVATE"}).encode()
    content, result = observe(http_failure(404, payload))
    assert result["execution_status"] == "success" and result["data_status"] == "unavailable"
    assert result["reason_code"] == "stocktwits_symbol_not_found"
    assert result["reason"] == content == "DATA_UNAVAILABLE: StockTwits HTTP 404 (Symbol not found)."
    assert "PRIVATE" not in str(result) + caplog.text


@pytest.mark.parametrize("status", [401, 403, 404, 429, 503])
def test_http_error_preserves_status_only(observe, caplog, status):
    content, result = observe(http_failure(status, b"<html>PRIVATE</html>"))
    assert result["data_status"] == "unavailable" and result["reason_code"] == f"stocktwits_http_{status}"
    assert result["reason"] == content == f"DATA_UNAVAILABLE: StockTwits HTTP {status}."
    assert "PRIVATE" not in str(result) + caplog.text


@pytest.mark.parametrize(("response", "reason"), [
    (TimeoutError("PRIVATE"), "stocktwits_timeout"),
    (URLError(TimeoutError("PRIVATE")), "stocktwits_timeout"),
    (URLError("PRIVATE"), "stocktwits_transport_error"),
    (b"<html>PRIVATE</html>", "stocktwits_invalid_response"),
    (b'{"messages":null}', "stocktwits_invalid_response"),
])
def test_transport_and_invalid_payload_are_unavailable(observe, caplog, response, reason):
    content, result = observe(response)
    assert result["reason_code"] == reason and result["data_status"] == "unavailable"
    assert "PRIVATE" not in content + str(result) + caplog.text


def test_retry_can_observe_available_empty_or_historical_coverage(observe):
    _, first = observe(http_failure(429, b""))
    message = {"created_at": "2024-11-24T08:30:00Z", "user": {"username": "investor"}, "body": "FPT.VN"}
    payload = json.dumps({"messages": [message]}).encode()
    content, retry = observe(payload, start_date="2024-11-24", end_date="2024-11-25")
    assert first["data_status"] == "unavailable" and retry["data_status"] == "available"
    assert first["tool_call_id"] != retry["tool_call_id"] and "reason_code" not in retry
    assert "@investor" in content and "FPT.VN" in content
    _, empty = observe(b'{"messages":[]}')
    assert empty["data_status"] == "empty"
    _, historical = observe(payload, start_date="2024-11-20", end_date="2024-11-21")
    assert historical["data_status"] == "unavailable" and "recent items" in historical["reason"]
