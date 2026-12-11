"""HTTP lifecycle with a clock-controlled provider; scheduler runs without a browser."""

from concurrent.futures import ThreadPoolExecutor
from datetime import date, datetime, timedelta, timezone
from types import SimpleNamespace
from uuid import uuid4

import pytest
from fastapi import FastAPI, Header
from fastapi.testclient import TestClient

from risk_dashboard.modules.auth.application.dependencies import resolve_principal
from risk_dashboard.modules.pro_lab.api.quanta_workspace import router
from risk_dashboard.modules.pro_lab.application import quanta_market as market
from risk_dashboard.modules.pro_lab.application import quanta_worker as worker

CODE = """strategy "Daily"
params:
  size = 50pct in [1pct..100pct]
detect:
  c = market.close
act:
  when c > 0 and not position.is_long:
    enter long with wnav size
  when position.is_long:
    close long
render:
  panel main:
    line c as "Close" in cyan"""
ROOT = "/simulation/workspace"
CAPITAL = 100_000_000


@pytest.fixture
def lab(monkeypatch, tmp_path):
    from risk_dashboard.platform.database.config import clear_db_path_cache

    monkeypatch.setenv("RISK_DASHBOARD_DB_PATH", str(tmp_path / "workspace.db"))
    clear_db_path_cache()
    owner = str(uuid4())

    class Clock:
        day = 17
        hour = 10

        def now(self):
            return datetime(2025, 1, self.day, self.hour, tzinfo=timezone.utc)

    clock = Clock()
    days = [date(2025, 1, 2) + timedelta(days=i) for i in range(28)]
    points = [
        dict(date=d.isoformat(), open=10000, high=11000, low=9000, close=10500, volume=31000)
        for d in days
        if d.weekday() < 5
    ]
    monkeypatch.setattr(market, "now", clock.now)
    monkeypatch.setattr(
        market.DataHubService,
        "get_instrument_history",
        lambda *a, **kw: {"source": "vnstock", "as_of": clock.now().isoformat(), "points": points},
    )
    app = FastAPI()
    app.include_router(router)

    def principal(x_owner: str = Header(default=owner)):
        return SimpleNamespace(account_id=x_owner)

    app.dependency_overrides[resolve_principal] = principal
    yield TestClient(app), clock
    clear_db_path_cache()


def post(client, path, data):
    r = client.post(ROOT + path, json=data)
    assert r.status_code == 200, r.text
    return r.json()


def saved(client, **overrides):
    data = dict(
        request_id=str(uuid4()),
        name="QA",
        ticker="FPT",
        code=CODE,
        start="2025-01-02",
        end="2025-01-17",
        capital=CAPITAL,
    )
    data.update(overrides)
    return post(client, "/backtests", data)


def active(client, test):
    data = dict(request_id=str(uuid4()), backtest_id=test["id"], capital=CAPITAL)
    item = post(client, "/sessions", data)
    assert post(client, "/sessions", data)["id"] == item["id"]
    return item


def test_version_isolation_and_closed_browser_restart(lab):
    client, clock = lab
    key = str(uuid4())
    test = saved(client, request_id=key)
    assert test["version"]["version"] == 1
    assert saved(client, request_id=key)["id"] == test["id"]
    assert test["result"]["plots"][0]["title"] == "Close"
    assert test["result"]["trades"][0]["entrySignal"] < test["result"]["trades"][0]["entryDate"]
    paper = active(client, test)
    path = "/sessions/" + paper["id"]
    v2 = saved(
        client,
        base_version=test["version"]["id"],
        code=CODE.replace("size = 50pct", "size = 25pct"),
    )
    assert v2["version"]["version"] == 2
    assert client.get(ROOT + path, headers={"X-Owner": "other"}).status_code == 404
    assert (
        client.post(
            ROOT + path + "/control",
            headers={"X-Owner": "other"},
            json={"action": "pause", "revision": 0},
        ).status_code
        == 404
    )
    assert (
        client.get(ROOT + "/backtests/" + test["id"], headers={"X-Owner": "other"}).status_code
        == 404
    )
    clock.day = 20
    worker.tick()
    # Second poll simulates a restarted worker with no in-memory execution state.
    clock.day = 21
    with ThreadPoolExecutor(max_workers=2) as pool:
        list(pool.map(lambda _: worker.tick(), range(2)))
    worker.tick()
    row = client.get(ROOT + path).json()
    assert row["version"] == 1 and row["position"]["shares"] == 4900
    assert row["cash"] == pytest.approx(CAPITAL - 4900 * 10000 * 1.0015)
    fills = [e for e in row["events"] if e["type"] == "fill"]
    assert len(fills) == 1 and fills[0]["signalTime"] == "2025-01-20"
    assert row["pending"]["side"] == "sell"
    clock.day = 23
    worker.tick()
    assert client.get(ROOT + path).json()["position"] is not None
    clock.day = 24
    worker.tick()
    row = client.get(ROOT + path).json()
    assert row["position"] is None
    assert row["realized"] == pytest.approx(-4900 * 10000 * 0.004)
    assert row["equity"] == pytest.approx(CAPITAL + row["realized"])
    assert len({p["time"] for p in row["curve"]}) == len(row["curve"])


def test_pause_resume_and_liquidation(lab):
    client, clock = lab
    paper = active(client, saved(client))
    path = "/sessions/" + paper["id"]

    def current():
        return client.get(ROOT + path).json()

    def control(action):
        return post(
            client, path + "/control", {"action": action, "revision": current()["revision"]}
        )

    clock.day = 20
    worker.tick()
    assert current()["pending"]
    control("pause")
    clock.day = 22
    worker.tick()
    assert not current()["pending"] and not current()["position"]
    control("resume")
    clock.day = 24
    worker.tick()
    assert current()["position"]["entryDate"] == "2025-01-24"
    control("liquidate")
    clock.day = 27
    worker.tick()
    assert current()["status"] == "closing"
    clock.day = 29
    worker.tick()
    assert current()["status"] == "ended" and not current()["position"]
    clock.day = 29
    old = current()
    worker.tick()
    assert current() == old


def test_save_without_backtest_and_retry_after_data_correction(lab, monkeypatch):
    client, clock = lab
    spec = dict(request_id=str(uuid4()), name="Named", ticker="FPT", code=CODE)
    version = post(client, "/versions", spec)
    assert post(client, "/versions", spec)["id"] == version["id"]
    assert client.get(ROOT + "/library").json()["backtests"] == []
    test = saved(client, name="Named", base_version=version["id"])
    assert test["version"]["id"] == version["id"]
    paper = active(client, test)
    path = ROOT + "/sessions/" + paper["id"]
    clock.day = 20
    worker.tick()
    clock.day = 21
    original = market.observation

    def revised(ticker, at):
        source, bars, opening = original(ticker, at)
        return (
            source,
            [{**b, "close": 9800} if b["time"] == "2025-01-20" else b for b in bars],
            opening,
        )

    with monkeypatch.context() as m:
        m.setattr(market, "observation", revised)
        worker.tick()
    waiting = client.get(path).json()
    assert waiting["issue"] and not waiting["position"] and waiting["pending"]["side"] == "buy"
    worker.tick()
    item = client.get(path).json()
    assert not item["issue"] and item["position"]
    frozen = post(
        client,
        "/sessions/" + paper["id"] + "/control",
        {"action": "finish", "revision": item["revision"]},
    )
    assert (
        frozen["status"] == "ended"
        and frozen["position"] == item["position"]
        and not frozen["pending"]
    )
    clock.day = 28
    worker.tick()
    assert client.get(path).json() == frozen
    old = client.get(ROOT + "/backtests/" + test["id"]).json()
    assert old["manifest"] == test["manifest"] and old["bars"] == test["bars"]


def test_intraday_bar_is_excluded_and_user_cannot_reuse_other_version(lab):
    client, clock = lab
    with pytest.raises(ValueError, match="cổ phiếu"):
        market.history("BTC-USD", clock.now())
    bars = market.history("FPT", datetime(2025, 1, 17, 6, tzinfo=timezone.utc))[1]
    assert bars[-1]["time"] == "2025-01-16"
    test = saved(client)
    r = client.post(
        ROOT + "/versions",
        headers={"X-Owner": "different"},
        json={
            "request_id": str(uuid4()),
            "base_version": test["version"]["id"],
            "ticker": "FPT",
            "name": "copy",
            "code": CODE,
        },
    )
    assert r.status_code == 404
    assert client.get(ROOT + "/library", headers={"X-Owner": "different"}).json() == {
        "versions": [],
        "backtests": [],
    }


def test_open_fill_and_sealed_close_are_distinct_after_worker_restart(lab, monkeypatch):
    import time as timer

    client, clock = lab
    record = active(client, saved(client))
    path = ROOT + "/sessions/" + record["id"]
    clock.day = 20
    worker.tick()
    clock.day, clock.hour = 21, 3
    monkeypatch.setenv("ENABLE_QUANTA_PAPER_WORKER", "1")
    worker.start()
    try:
        deadline = timer.monotonic() + 6
        while timer.monotonic() < deadline and not client.get(path).json()["position"]:
            timer.sleep(0.05)
    finally:
        worker.stop()
    item = client.get(path).json()
    assert item["position"] and not item["pending"]
    assert item["cursor"] == "2025-01-20"
    fills = [e for e in item["events"] if e["type"] == "fill"]
    assert (
        len(fills) == 1
        and fills[0]["rawPrice"] == 10000
        and fills[0]["recordedAt"] == clock.now().isoformat()
    )
    worker.tick()
    assert client.get(path).json() == item
    clock.hour = 10
    worker.tick()
    item = client.get(path).json()
    assert item["cursor"] == "2025-01-21" and item["pending"]["side"] == "sell"
    assert len([e for e in item["events"] if e["type"] == "fill"]) == 1
    assert item["curve"][-1]["price"] == 10500


def test_new_process_can_resume_but_not_duplicate_a_committed_bar(lab):
    import json
    import subprocess
    import sys

    client, clock = lab
    rec = active(client, saved(client))
    clock.day = 20
    worker.tick()
    clock.day = 21
    source, bars = market.history("FPT", clock.now())
    task = {"at": clock.now().isoformat(), "bars": bars, "source": source}
    program = """
import json, sys
from datetime import datetime
from risk_dashboard.modules.pro_lab.application import quanta_worker as w
data=json.load(sys.stdin)
w.market.now=lambda: datetime.fromisoformat(data['at'])
w.market.observation=lambda *_: (data['source'],data['bars'],None)
w.tick()
"""
    path = ROOT + "/sessions/" + rec["id"]
    snapshots = []
    for _ in range(2):
        subprocess.run(
            [sys.executable, "-c", program],
            input=json.dumps(task),
            text=True,
            check=True,
            timeout=30,
        )
        snapshots.append(client.get(path).json())
    assert snapshots[0] == snapshots[1]
    assert snapshots[0]["position"]["shares"] == 4900


def test_research_frozen_oos_replay_and_paper(lab, monkeypatch):
    import math

    client, clock = lab
    days = [date(2023, 1, 2) + timedelta(days=i) for i in range(730)]
    bars = [
        dict(time=d.isoformat(), open=round(10000+1400*math.sin(i/8)), high=12000,
             close=round(10000+1450*math.sin((i+0.6)/8)), low=8000, volume=10000 + i % 4 * 8000)
        for i, d in enumerate(days) if d.weekday() < 5
    ]
    monkeypatch.setattr(market, "history", lambda ticker, at: ("fixture", bars))
    req = dict(ticker="FPT", start="2023-01-02", holdout_start="2024-01-02", end="2024-12-27",
               capital=CAPITAL, slippage_bps=5)
    study = post(client, "/research", req)
    assert post(client, "/research", req)["id"] == study["id"]
    root = "/research/" + study["id"]
    assert client.get(ROOT+root, headers={"X-Owner":"other"}).status_code == 404
    assert client.get(ROOT+root+"/inputs", headers={"X-Owner":"other"}).status_code == 404
    assert client.post(ROOT+"/research", json={**req, "slippage_bps":7}).status_code == 409
    r = study["result"]
    assert len(r["trials"]) == 12 and len(r["finalists"]) == 3
    assert r["validation_to"] < req["holdout_start"] <= r["dates"][0]
    assert all(len(f["equity"]) == len(r["dates"]) for f in r["finalists"])
    rec = r["finalists"][0]
    record = post(client, root+"/replay/"+rec["backtest_id"], {})
    assert record["version"]["id"] == rec["version_id"]
    assert record["manifest"]["research_dataset_hash"] == study["dataset_hash"]
    assert [x["equity"] for x in record["result"]["equityCurve"]] == rec["equity"]
    assert all(t["entrySignal"] >= r["dates"][0] for t in record["result"]["trades"])
    session = active(client, record)
    assert session["backtest_id"] == rec["backtest_id"] and session["version_id"] == rec["version_id"]
    # Changing only holdout prices cannot change any development trial or selected parameters.
    for b in bars:
        if b["time"] >= req["holdout_start"]:
            b["close"] = 9500
    other = client.post(ROOT+"/research", headers={"X-Owner":"independent"}, json=req).json()
    assert r["trials"] == other["result"]["trials"]
    assert study["dataset_hash"] != other["dataset_hash"]
    assert post(client, root+"/replay/"+rec["backtest_id"], {}) == record
    assert client.delete(ROOT+root, headers={"X-Owner":"other"}).status_code == 404
    assert client.delete(ROOT+root).status_code == 200
    assert client.delete(ROOT+root).status_code == 200
    assert client.get(ROOT+"/research").json()["items"] == []
    assert client.get(ROOT+root).status_code == client.get(ROOT+root+"/inputs").status_code == 404
    assert client.post(ROOT+"/research",json=req).status_code == 409
    assert client.post(ROOT+"/research",json={**req, "slippage_bps":7}).status_code == 409
    assert post(client, root+"/replay/"+rec["backtest_id"], {}) == record
    assert client.get(ROOT+"/sessions/"+session["id"]).status_code == 200
    assert client.get(ROOT+"/research/"+other["id"], headers={"X-Owner":"independent"}).status_code == 200


def test_interrupted_research_resumes_frozen_data_and_publishes_once(lab, monkeypatch):
    client, _ = lab
    days = [date(2023, 1, 1) + timedelta(days=i) for i in range(380)]
    bars = [dict(time=d.isoformat(), open=10000, high=10100, low=9900, close=10000, volume=10000)
            for d in days if d.weekday() < 5]
    req = dict(ticker="HPG", start="2023-01-02", holdout_start="2023-09-01", end="2023-12-29")
    monkeypatch.setattr(market, "history", lambda *_: ("fixture", bars))
    calculate = market.calculate

    def interrupt(task):
        if task["mode"] == "research_holdout":
            raise RuntimeError("worker interrupted")
        return calculate(task)

    with monkeypatch.context() as m:
        m.setattr(market, "calculate", interrupt)
        assert client.post(ROOT+"/research", json=req).status_code == 503
    study = client.get(ROOT+"/research").json()["items"][0]
    assert not study["completed"] and not client.get(ROOT+"/library").json()["backtests"]
    # A retry must use the reservation even if the market provider is now unavailable.
    monkeypatch.setattr(market, "history", lambda *_: pytest.fail("history fetched on retry"))
    with ThreadPoolExecutor(max_workers=2) as pool:
        reports = list(pool.map(lambda _: post(client, "/research", req), range(2)))
    assert reports[0] == reports[1]
    assert len(client.get(ROOT+"/library").json()["backtests"]) == 3
    assert reports[0]["id"] == study["id"]


def test_generated_ideas_are_fit_only_and_freeze_the_executable_rules(lab, monkeypatch):
    import math

    client, _ = lab
    bars = []
    for i in range(1460):
        day = date(2021, 1, 2) + timedelta(days=i)
        if day.weekday() < 5:
            bars.append(dict(time=day.isoformat(), open=round(10000+500*math.sin(i/6)),
                             close=round(10000+500*math.sin((i+1)/6)), high=10900,
                             low=9100, volume=300000+(i%4)*60000))
    monkeypatch.setattr(market, "history", lambda *_: ("fixture", bars))
    req = dict(ticker="FPT", generation="discovery", start="2021-01-04",
               holdout_start="2024-01-02", end="2024-12-27")
    preview = post(client, "/research/ideas", req)
    assert 1 <= len(preview["ideas"]) <= 3
    assert preview["examined"] > len(preview["ideas"])
    assert all(i["events"] >= preview["min_events"] and i["lift_pp"] > 0 for i in preview["ideas"])
    assert {c["family"] for c in preview["candidates"]} == {i["family"] for i in preview["ideas"]}
    assert len(preview["ideas"]) <= len(preview["candidates"]) <= 2 * len(preview["ideas"])
    assert preview["method"] == "quanta-mechanism-discovery-v2"
    tiny = post(client, "/research/ideas", {**req, "capital": 100})
    assert tiny["fit_capital"] == 100 and not tiny["candidates"]  # Cannot fund a board lot.
    costly = post(client, "/research/ideas", {**req, "slippage_bps": 950})
    assert costly["fit_slippage_bps"] == 950 and not costly["ideas"]
    assert client.get(ROOT+"/research").json()["items"] == []

    # Change every validation and holdout price. Preview still has the same code and scores.
    for bar in bars:
        if bar["time"] > preview["fit_to"]:
            for k in ("open", "close", "high", "low"):
                bar[k] += 100
    assert post(client, "/research/ideas", req) == preview
    assert client.post(ROOT+"/research", json={**req, "idea_signature": "0"*64}).status_code == 409
    assert client.get(ROOT+"/research").json()["items"] == []
    study = post(client, "/research", {**req, "idea_signature": preview["signature"]})
    assert study["config"]["candidates"] == preview["candidates"]
    assert study["config"]["discovery"]["ideas"] == preview["ideas"]
    assert post(client, "/research", req)["id"] == study["id"]
    result = study["result"]
    assert result["fit_to"] == preview["fit_to"] < result["validation_from"]
    assert result["finalists"]
    for winner in result["finalists"]:
        trial = next(t for t in result["trials"] if t["id"] == winner["id"])
        assert trial["selected"] and trial["validation"]["totalTrades"] > 0
        assert trial["validation_checks"]["passed"]
        assert len(trial["validation_checks"]["windows"]) == 2
        assert "benchmark_return_pct" in winner
        replay = post(client, "/research/" + study["id"] + "/replay/" + winner["backtest_id"], {})
        assert replay["version"]["code"] == winner["code"]
    old_mode = {**req, "generation": "templates"}
    assert client.post(ROOT+"/research", json=old_mode).status_code == 409
    assert client.get(ROOT+"/research", headers={"X-Owner":"other"}).json()["items"] == []

    # The research history may be sparse in validation; zero fills cannot win by default.
    for bar in bars:
        if preview["fit_to"] < bar["time"] < req["holdout_start"]:
            bar["volume"] = 0
    no_winner = client.post(ROOT+"/research", headers={"X-Owner":"thin-market"}, json=req)
    assert no_winner.status_code == 200, no_winner.text
    empty = no_winner.json()["result"]
    assert empty["trials"] and not empty["finalists"] and not any(t["selected"] for t in empty["trials"])
    assert not client.get(ROOT+"/library", headers={"X-Owner":"thin-market"}).json()["backtests"]


def test_flat_market_does_not_create_or_lock_an_idea(lab, monkeypatch):
    client, _ = lab
    days = [date(2023, 1, 2) + timedelta(days=i) for i in range(680)]
    bars = [dict(time=d.isoformat(), open=10000, high=10000, low=10000, close=10000, volume=10000)
            for d in days if d.weekday() < 5]
    monkeypatch.setattr(market, "history", lambda *_: ("flat", bars))
    req = dict(ticker="FPT", generation="discovery", start="2023-01-02",
               holdout_start="2024-01-02", end="2024-10-30")
    plan = post(client, "/research/ideas", req)
    assert not plan["ideas"] and not plan["candidates"]
    response = client.post(ROOT+"/research", json=req)
    assert response.status_code == 422 and "Chưa tìm được" in response.json()["detail"]
    assert client.get(ROOT+"/research").json()["items"] == []


def test_office_excerpt_through_research_replay_and_paper(lab, monkeypatch):
    from risk_dashboard.modules.pro_lab.api import quanta_workspace as api
    from risk_dashboard.modules.pro_lab.autoquant import office_hypotheses as hypotheses
    client, _ = lab
    quote = "Mua khi RSI(14) dưới 30 và thoát khi RSI(14) trên 70."
    sentiment = "Mua khi tâm lý thị trường tích cực và RSI dưới 30."
    sid = "office-qa"
    snap = {"id":sid, "date":"2024-12-20", "ticker":"FPT.VN", "mode":"archive", "reports":{"market_report":quote+"\n\n"+sentiment}}

    async def snapshot(principal, session):
        assert session == sid
        if principal.account_id == "other":
            from fastapi import HTTPException
            raise HTTPException(404)
        return snap
    monkeypatch.setattr(api,"report_snapshot",snapshot)
    monkeypatch.delenv("OPENAI_API_KEY",raising=False)
    url = "/research/office-drafts"
    ref = {"session_id":sid,"report_key":"market_report","excerpt":quote}
    draft = post(client,url,ref)
    assert draft["status"] == "ready" and draft["source"]["ticker"] == "FPT" and draft["method"] == "local"
    assert post(client,url,ref) == draft
    assert client.post(ROOT+url,json={**ref,"excerpt":"Mua khi tin vừa xuất hiện"}).status_code == 422
    assert client.post(ROOT+url,json=ref,headers={"X-Owner":"other"}).status_code == 404
    assert client.get(ROOT+url+"/"+draft["id"],headers={"X-Owner":"other"}).status_code == 404
    mixed = post(client,url,{**ref,"excerpt":sentiment})
    assert mixed["status"] == "blocked" and "RSI" in mixed["technical_note"]
    snap["ticker"]="BTC-USD"
    assert "BTC-USD" in post(client,url,ref)["reasons"][0]
    assert post(client,url,{**ref,"excerpt":sentiment,"intent":"propose"})["status"]=="blocked"
    snap["ticker"]="FPT.VN"
    observation="RSI(14) ở mức 38 trong phiên gần nhất."
    snap["reports"]["market_report"] += "\n\n" + observation
    async def propose_test(_text, *, owner, propose=False):
        if not propose:
            return None, "Chỉ mô tả dữ liệu.", "local", "test-model"
        return hypotheses.Rule.model_validate(draft["rule"]), None, "local", "test-model"
    with monkeypatch.context() as patch:
        patch.setenv("OPENAI_API_KEY","fixture")
        patch.setattr(hypotheses,"_model_rule",propose_test)
        item={**ref,"excerpt":observation}
        assert post(client,url,item)["can_propose"] is True
        proposed=post(client,url,{**item,"intent":"propose"})
        assert proposed["source"]["intent"]=="propose" and proposed["source"]["excerpt"]==observation
    days = [date(2023,1,1)+timedelta(days=i) for i in range(720)]
    bars = [dict(time=d.isoformat(),open=10000,high=11000,low=9000,close=10000,volume=100000) for d in days if d.weekday()<5]
    monkeypatch.setattr(market,"history",lambda *_: ("fixture",bars))
    req = dict(ticker="FPT",generation="office",office_draft=draft["id"],start="2023-01-02",holdout_start="2024-01-02",end="2024-12-20")
    assert client.post(ROOT+"/research",json={**req,"ticker":"HPG"}).status_code == 422
    assert client.post(ROOT+"/research",json=req,headers={"X-Owner":"other"}).status_code == 404
    assert client.post(ROOT+"/research",json={**req,"generation":"discovery"}).status_code == 422
    study = post(client,"/research",req)
    assert post(client,"/research",req)["id"] == study["id"]
    assert study["config"]["office"]==draft
    finalist, = study["result"]["finalists"]
    assert finalist["code"] == draft["rule"]["code"]
    backtest = post(client,"/research/"+study["id"]+"/replay/"+finalist["backtest_id"],{})
    assert backtest["version"]["code"] == draft["rule"]["code"]
    assert active(client,backtest)["version_id"] == finalist["version_id"]
    assert client.post(ROOT+"/research",json={**req,"slippage_bps":7}).status_code == 409

    # Insufficient indicator history must not consume a new holdout reservation.
    long_quote = "Mua khi giá đóng cửa vượt SMA 200 phiên."
    snap.update(ticker="FPT.VN", reports={"market_report":long_quote})
    async def long_signal(_text, **_):
        return hypotheses.Rule(name="SMA200",entry="Trên SMA200",exit="Dưới SMA200",
                               assumptions="30% vốn",code='detect:\n  avg = sma(market.close,200)\nact:\n  when market.close > avg:\n    enter long with wnav 30pct\n  when market.close < avg:\n    close long'), None, 'local', 'test-model'
    monkeypatch.setattr(hypotheses,"_model_rule",long_signal)
    long_draft=post(client,url,{**ref,"excerpt":long_quote})
    short_req={**req,"office_draft":long_draft["id"],"holdout_start":"2023-09-01","end":"2023-12-22"}
    reject=client.post(ROOT+"/research",json=short_req)
    assert reject.status_code == 422 and "200" in reject.json()["detail"]
    assert len(client.get(ROOT+"/research").json()["items"]) == 1

    async def invalid_model(_text, **_options):
        return hypotheses.Rule(name="Test",entry="Test",exit="Test",assumptions="Test",code="missing_rule"),None,"local","test-model"
    monkeypatch.setattr(hypotheses,"_model_rule",invalid_model)
    snap.update(ticker="FPT", reports={"market_report":"Buy the moving average breakout."})
    assert post(client,url,{**ref,"excerpt":snap["reports"]["market_report"]})["status"]=="blocked"


def test_office_model_crossover_matches_preview_and_runner():
    from risk_dashboard.modules.pro_lab.autoquant.office_rule_spec import OfficeRuleSpec
    lhs, rhs = {"kind":"ema","value":9}, {"kind":"ema","value":21}
    def condition(op):
        return {"left":lhs,"op":op,"right":rhs}
    spec = dict(name="EMA",entry=[condition("cross_up")],exit=[condition("cross_down")],
                size_pct=30,exit_join="or",assumptions="Giá đóng cửa.")
    quote = "ema 9 cat len ema 21, thoat khi cat nguoc lai"
    rule = OfficeRuleSpec.model_validate(spec).rule(quote)
    assert rule["entry"]=="EMA(9) cắt lên EMA(21)"
    assert "ema(market.close, 9) crossover ema(market.close, 21)" in rule["code"]
    assert market.calculate({"mode":"validate","code":rule["code"]})["warmup"] >= 20
    with pytest.raises(ValueError):
        OfficeRuleSpec.model_validate({**spec,"entry":[condition("above")]}).rule(quote)

    stop = {"left":{"kind":"loss"},"op":"at_least","right":{"kind":"number","value":4}}
    rule = OfficeRuleSpec.model_validate({**spec,"exit":[condition("cross_down"),stop]}).rule(quote)
    assert market.calculate({"mode":"validate","code":rule["code"]})["warmup"] >= 20


def test_office_rsi_decimal_is_observed_value_not_lookback():
    from risk_dashboard.modules.pro_lab.autoquant.office_rule_spec import OfficeRuleSpec
    rule=OfficeRuleSpec.model_validate({
        "name":"RSI reversal", "entry":[{"left":{"kind":"rsi","value":14},"op":"cross_up","right":{"kind":"number","value":50}}],
        "exit":[{"left":{"kind":"rsi","value":14},"op":"cross_down","right":{"kind":"number","value":50}}],
        "exit_join":"or","size_pct":30,"assumptions":"Chu kỳ giả định 14 phiên, 30% vốn."})
    assert "rsi(market.close, 14)" in rule.rule("rsi 44,71, duoi nguong 50",propose=True)["code"]
    with pytest.raises(ValueError,match="Chu kỳ"):
        rule.rule("rsi(21) o muc 44,71",propose=True)
