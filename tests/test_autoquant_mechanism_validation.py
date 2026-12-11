"""Exercise the frozen discovery validation policy with the real daily simulator."""
from datetime import date, timedelta

import pytest

from risk_dashboard.modules.pro_lab.api.quanta_workspace import ResearchPlan
from risk_dashboard.modules.pro_lab.application import quanta_market as market
from risk_dashboard.modules.pro_lab.autoquant import campaigns
from risk_dashboard.platform.database.config import clear_db_path_cache


RULE = """detect:
  enter_rule = market.volume > 5000
act:
  when enter_rule and not position.is_long:
    enter long with wnav 30pct
  when position.is_long:
    close long"""


@pytest.fixture
def research(monkeypatch, tmp_path):
    monkeypatch.setenv("RISK_DASHBOARD_DB_PATH", str(tmp_path / "research.db"))
    clear_db_path_cache()
    start = date(2022, 1, 3)
    days = [start + timedelta(days=i) for i in range(315)]
    days = [d for d in days if d.weekday() < 5]
    req = ResearchPlan(ticker="FPT", generation="discovery", start=days[0],
                       holdout_start=days[180], end=days[-1], slippage_bps=0)
    calculate = market.calculate

    def frozen(task):
        if task["mode"] == "discover_ideas":
            return {"method": method, "ideas": [],
                    "candidates": [{"id": "timing", "family": "timing", "name": "Nhịp",
                                    "size_pct": 30, "code": RULE}]}
        return calculate(task)

    monkeypatch.setattr(market, "calculate", frozen)

    method = "quanta-mechanism-discovery-v2"

    def run(case, owner, holdout_price=10000, legacy=False):
        nonlocal method
        method = "quanta-rule-discovery-v1" if legacy else "quanta-mechanism-discovery-v2"
        bars = []
        for i, day in enumerate(days):
            phase = i % 6
            exit_price = 11000
            if case == "loss" or case == "unstable" and i >= 150:
                exit_price = 9900
            if case == "stress":
                exit_price = 10050
            if case == "concentrated":
                exit_price = 10080 if i < 150 else 15000 if i < 156 else 9800
            price = 10000 if phase < 4 else exit_price
            if case == "buy_hold":
                price = round(10000 * 1.004 ** i)
            if i >= 180:
                price = holdout_price
            signal = phase == 0 and (case != "single" or i == 120)
            bars.append(dict(time=day.isoformat(), open=price, close=price, high=price, low=price,
                             volume=10000 if signal else 1000))
        monkeypatch.setattr(market, "history", lambda *_: ("fixture", bars))
        return campaigns.run(owner, req)

    yield run
    clear_db_path_cache()


@pytest.mark.parametrize(("case", "failure"), [
    ("loss", "economic_hurdle"), ("single", "closed_trades"),
    ("unstable", "stable_windows"), ("stress", "adverse_slippage"),
    ("buy_hold", "economic_hurdle"), ("concentrated", "realized_without_best"),
])
def test_rejects_failed_hurdles_without_releasing_a_version(research, case, failure):
    study = research(case, case)
    trial, = study["result"]["trials"]
    checks = trial["validation_checks"]
    assert not checks["passed"] and failure in checks["failed_checks"]
    assert not trial["selected"] and not study["result"]["finalists"]
    assert trial["reason"] and trial["reason"] != "Xếp sau theo tiêu chí xác thực"
    if case == "single":
        assert checks["closed_trades"] == 1
    if case == "stress":
        assert checks["net_return_pct"] > 0 >= checks["stress_return_pct"]
    if case == "buy_hold":
        assert checks["benchmark_return_pct"] > checks["net_return_pct"] > 0
    if case == "concentrated":
        assert checks["failed_checks"] == ["realized_without_best"]


def test_stable_returns_use_disjoint_accounts_and_holdout_never_changes_selection(research):
    study = research("stable", "stable-a")
    report = study["result"]
    trial, = report["trials"]
    checks = trial["validation_checks"]
    assert trial["selected"] and checks["passed"] and len(report["finalists"]) == 1
    assert report["validation_policy"] == study["config"]["discovery"]["validation_policy"]
    left, right = checks["windows"]
    assert report["validation_from"] == left["from"] < left["to"] < right["from"] < right["to"] == report["validation_to"]
    assert all(w["closed_trades"] == 5 for w in checks["windows"])
    assert checks["stress_return_pct"] < checks["net_return_pct"]
    changed = research("stable", "stable-b", holdout_price=11000)
    assert changed["dataset_hash"] != study["dataset_hash"]
    assert changed["result"]["trials"] == report["trials"]
    assert research("loss", "stable-a") == study


def test_legacy_discovery_reservation_retains_original_selection_and_report(research):
    study = research("single", "existing", legacy=True)
    report = study["result"]
    trial, = report["trials"]
    assert trial["selected"] and len(report["finalists"]) == 1
    assert "validation_policy" not in report and "validation_checks" not in trial
    assert research("loss", "existing") == study
