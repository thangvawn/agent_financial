from risk_dashboard.modules.market_portfolio.application import derivatives_feed


class _Response:
    def __init__(self, payload):
        self.payload = payload

    def raise_for_status(self):
        return None

    def json(self):
        return self.payload


def test_derivatives_feed_returns_all_standard_contracts_without_synthetic_values(monkeypatch, tmp_path):
    monkeypatch.setattr(derivatives_feed, "_CACHE_PATH", tmp_path / "derivatives.json")

    def fake_get(url, params=None, timeout=8, headers=None):
        if params is None:
            # Contracts discovery is intentionally unavailable so the feed stays
            # on the DNSE one-minute source and reports realtime freshness.
            raise RuntimeError("contracts discovery unavailable")
        assert url == derivatives_feed._INTRADAY_URL
        assert params["symbol"] in {"VN30F1M", "VN30F2M", "VN30F1Q", "VN30F2Q"}
        return _Response([{"t": int(derivatives_feed.time.time()), "o": 1320, "h": 1325, "l": 1318, "c": 1322, "v": 1200}])

    monkeypatch.setattr(derivatives_feed.requests, "get", fake_get)
    payload = derivatives_feed.fetch_derivatives_snapshot(vn30_price=1320)

    assert payload["total"] == 4
    assert payload["freshness"] == "realtime"
    assert {item["symbol"] for item in payload["items"]} == {
        "VN30F1M", "VN30F2M", "VN30F1Q", "VN30F2Q"
    }
    assert all(item["price"] == 1322 for item in payload["items"])
    assert all(item["basis"] == 2 for item in payload["items"])


def test_directory_and_no_bar_do_not_claim_realtime(monkeypatch, tmp_path):
    monkeypatch.setattr(derivatives_feed, "_CACHE_PATH", tmp_path / "snapshot.json")
    monkeypatch.setattr(derivatives_feed, "_discover_contracts", lambda: {
        name: {"symbol": name + "-NOV", "marketPrice": 1000, "modifiedDate": "2026-10-01T01:00:00"}
        for name, _ in derivatives_feed.CONTRACTS
    })
    monkeypatch.setattr(derivatives_feed, "_latest_bar", lambda *args, **kwargs: None)
    result = derivatives_feed.fetch_derivatives_snapshot()
    assert result["stale"] and result["freshness"] == "stale"
    assert all(row["price"] == 1000 and row["source"] == "entrade_derivatives" for row in result["items"])


def test_columnar_minute_bars_use_quote_time_and_keep_volume(monkeypatch, tmp_path):
    monkeypatch.setattr(derivatives_feed, "_CACHE_PATH", tmp_path / "snapshot.json")
    monkeypatch.setattr(derivatives_feed, "_discover_contracts", lambda: {})
    stamp = int(derivatives_feed.time.time()) - 3600
    monkeypatch.setattr(derivatives_feed.requests, "get", lambda *args, **kwargs:
                        _Response({"c": [1200, 1205], "v": [7, 3], "t": [stamp - 60, stamp]}))
    result = derivatives_feed.fetch_derivatives_snapshot()
    assert result["freshness"] == "stale"
    assert all(x["price"] == 1205 and x["volume"] == 3 and x["quote_time"] == stamp for x in result["items"])
