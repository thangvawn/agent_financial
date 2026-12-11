from fastapi import FastAPI
from fastapi.testclient import TestClient

from risk_dashboard.modules.data_hub.api import public
from risk_dashboard.modules.data_hub.application.vn_market_feed import VnMarketFeedProducer


def board(time, *, matched):
    items = [
        {
            "symbol": symbol,
            "exchange": exchange,
            "price": 20000,
            "change_pct": 2 if matched else 0,
            "volume": 100 if matched else None,
            "value": 2000000 if matched else None,
        }
        for symbol, exchange in [("FPT", "HOSE"), ("SHS", "HNX"), ("ACV", "UPCOM")]
    ]
    return {"items": items, "source": "ssi", "freshness": "fresh", "as_of": time}


def test_reference_board_preserves_traded_heatmap_and_new_matches_replace_it(tmp_path, monkeypatch):
    producer = VnMarketFeedProducer(cache_dir=tmp_path)
    monkeypatch.setattr(public, "_vn_market", producer)
    app = FastAPI()
    app.include_router(public.router)
    client = TestClient(app)
    endpoint = "/data-hub/vn-market/heatmap"
    close = board("2026-12-10T08:00:00+00:00", matched=True)
    opening = board("2026-12-11T01:33:00+00:00", matched=False)
    trades = board("2026-12-11T02:16:00+00:00", matched=True)

    # Upgrade an existing snapshot without a historical sidecar.
    producer._write_json(producer.snapshot_path, close)
    for _ in range(2):
        monkeypatch.setattr(producer, "_fetch_snapshot_live", lambda: opening)
        assert producer.snapshot(force_refresh=True)["items"][0]["volume"] is None
        archived = client.get(endpoint).json()
        assert archived["board_state"] == "last_traded" and archived["freshness"] == "stale"
        assert archived["as_of"] == close["as_of"] == archived["last_success_at"]
        assert archived["latest_board_as_of"] == opening["as_of"]
        assert sum(row["value"] for row in archived["items"]) == 6000000
    # Only one stock has matched in the new session; no old turnover is mixed in.
    trades["items"][1:] = opening["items"][1:]
    monkeypatch.setattr(producer, "_fetch_snapshot_live", lambda: trades)
    producer.snapshot(force_refresh=True)
    current = client.get(endpoint).json()
    assert current["board_state"] == "trading" and current["as_of"] == trades["as_of"]
    assert sum(row["value"] or 0 for row in current["items"]) == 2000000
    assert producer._load_json(producer.last_traded_path)["as_of"] == trades["as_of"]


def test_cold_reference_board_is_available_without_inventing_market_activity(tmp_path, monkeypatch):
    producer = VnMarketFeedProducer(cache_dir=tmp_path)
    monkeypatch.setattr(public, "_vn_market", producer)
    app = FastAPI()
    app.include_router(public.router)
    client = TestClient(app)
    assert client.get("/data-hub/vn-market/heatmap").json()["board_state"] == "unavailable"
    producer._write_json(producer.snapshot_path, board("2026-12-11T01:33:00+00:00", matched=False))
    data = client.get("/data-hub/vn-market/heatmap").json()
    assert data["board_state"] == "awaiting_trades" and data["total"] == 3
    assert all(row["value"] is None for row in data["items"])
    assert not producer.last_traded_path.exists()


def test_slow_previous_close_never_overwrites_a_new_trading_session(tmp_path, monkeypatch):
    from threading import Event

    from risk_dashboard.modules.data_hub.application import vn_market_feed as feed

    producer = VnMarketFeedProducer(cache_dir=tmp_path)
    entered, release = Event(), Event()
    old = board("2026-12-10T08:12:08+00:00", matched=True)
    current = board("2026-12-11T02:16:00+00:00", matched=True)
    opening = board("2026-12-11T01:33:00+00:00", matched=False)
    monkeypatch.setattr(feed, "non_commercial_feed_disabled", lambda: False)

    def slow_close(universe, before):
        entered.set()
        assert release.wait(timeout=5)
        return old

    monkeypatch.setattr(feed, "fetch_previous_traded_board", slow_close)
    assert producer.recover_previous_close(opening["items"], opening, request=True)
    assert entered.wait(timeout=5)
    try:
        assert producer.recover_previous_close(opening["items"], opening, request=False)
        monkeypatch.setattr(producer, "_fetch_snapshot_live", lambda: current)
        producer.snapshot(force_refresh=True)
    finally:
        release.set()
    assert producer._previous_board_lock.acquire(timeout=5)
    producer._previous_board_lock.release()
    assert producer._load_json(producer.previous_close_path)["as_of"] == old["as_of"]
    assert producer.heatmap_snapshot(opening)[0]["as_of"] == current["as_of"]
    assert not producer.recover_previous_close(opening["items"], opening, request=True)
