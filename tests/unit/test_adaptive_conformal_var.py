from __future__ import annotations

from typing import get_type_hints

import pytest

from risk_dashboard.engines.quant.analytics import AdaptiveConformalVaR
from risk_dashboard.modules.internal_ops.application.synthesizer import build_blocked_report
from risk_dashboard.modules.internal_ops.domain.contracts import (
    InvestigationRequest,
    OpsInvestigationReport,
)
from risk_dashboard.modules.market_portfolio.application.agent_tools import (
    get_market_snapshot,
    get_portfolio_snapshot,
)


def test_adaptive_conformal_var_update_multiple_steps() -> None:
    calibrator = AdaptiveConformalVaR(target_miscoverage=0.05, gamma_0=0.05)

    r1 = calibrator.update(actual_loss=0.04, predicted_var=0.02)  # hit = 1
    r2 = calibrator.update(actual_loss=0.01, predicted_var=0.02)  # hit = 0
    r3 = calibrator.update(actual_loss=0.03, predicted_var=0.02)  # hit = 1
    r4 = calibrator.update(actual_loss=0.02, predicted_var=0.02)  # hit = 0 (equal is not >)

    assert [r1["step"], r2["step"], r3["step"], r4["step"]] == [1, 2, 3, 4]
    assert [r1["hit"], r2["hit"], r3["hit"], r4["hit"]] == [1, 0, 1, 0]
    assert r1["cumulative_violation_rate"] == pytest.approx(1.0)
    assert r2["cumulative_violation_rate"] == pytest.approx(0.5)
    assert r3["cumulative_violation_rate"] == pytest.approx(0.6667)
    assert r4["cumulative_violation_rate"] == pytest.approx(0.5)
    assert calibrator.get_violation_rate() == pytest.approx(0.5)

    summary = calibrator.get_summary()
    assert summary["total_days"] == 4
    assert summary["actual_violation_rate"] == pytest.approx(0.5)


def test_adaptive_conformal_var_clamps_alpha_bounds() -> None:
    high_cal = AdaptiveConformalVaR(target_miscoverage=0.05, gamma_0=0.5)
    for _ in range(10):
        rec = high_cal.update(actual_loss=0.10, predicted_var=0.01)
    assert 0.01 <= rec["alpha_after"] <= 0.20

    low_cal = AdaptiveConformalVaR(target_miscoverage=0.05, gamma_0=0.5)
    for _ in range(10):
        rec = low_cal.update(actual_loss=0.0, predicted_var=0.05)
    assert 0.01 <= rec["alpha_after"] <= 0.20


def test_synthesizer_and_agent_tools_type_hints_resolve() -> None:
    synth_hints = get_type_hints(build_blocked_report)
    assert synth_hints["return"] is OpsInvestigationReport

    req = InvestigationRequest(
        investigation_type="data_freshness",
        purpose="Check blocked report",
        time_from="2026-09-01T00:00:00Z",
        time_to="2026-09-01T01:00:00Z",
    )
    blocked = build_blocked_report(
        rep_id="rep-1",
        inv_id="inv-1",
        req=req,
        reason="policy_denied",
        exp="2026-09-02T00:00:00Z",
        now_iso="2026-09-01T01:00:00Z",
    )
    assert blocked.status == "policy_blocked"
    assert blocked.limitations == ("policy_denied",)

    assert "return" in get_type_hints(get_market_snapshot)
    assert "return" in get_type_hints(get_portfolio_snapshot)
