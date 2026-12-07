"""Property-based tests for Tab 1 (BCTC) agent formula registry & numeric reviewer."""
from __future__ import annotations

import random

import pytest

from risk_dashboard.modules.financials_product.application.numeric_reviewer import (
    NumericClaim,
    NumericReviewer,
)
from risk_dashboard.modules.financials_product.domain.formula_registry import (
    get_formula,
    list_all_formulas,
    list_approved_formulas,
)
from risk_dashboard.modules.financials_product.schemas.agent_tools import (
    NumericValue,
    ProvenanceRef,
)

SEED = 20261210


def test_property_bctc_approved_formulas_resolve_cleanly() -> None:
    approved = list_approved_formulas()
    all_formulas = list_all_formulas()
    assert len(approved) >= 1
    assert set(f.formula_id for f in approved).issubset({f.formula_id for f in all_formulas})

    for entry in approved:
        assert entry.formula_id.strip()
        assert entry.version.strip()
        assert entry.expression.strip()
        assert entry.inputs
        resolved = get_formula(entry.formula_id, version=entry.version)
        assert resolved == entry
        with pytest.raises(ValueError, match="version mismatch"):
            get_formula(entry.formula_id, version="99.99.99")


def test_property_bctc_numeric_reviewer_grounding_and_drift_rejection() -> None:
    rng = random.Random(SEED)
    reviewer = NumericReviewer()
    units = ("VND", "VND_bn", "pct", "x", "ratio")
    periods = ("2024-Q4", "2025-Q1", "2025-Q2", "2025-FY")

    for idx in range(60):
        unit = rng.choice(units)
        period = rng.choice(periods)
        report_id = f"rpt-{idx % 5}"
        revision_id = f"rev-{idx % 3}"
        truth = rng.uniform(10.0, 50_000.0)
        evidence = NumericValue(
            value=truth,
            unit=unit,
            provenance=ProvenanceRef(
                report_id=report_id,
                revision_id=revision_id,
                period=period,
                source="bctc_cache",
                fetched_at="2026-11-29T00:00:00Z",
            ),
        )

        # Within tolerance (<= 1e-5 relative) must pass.
        jittered = truth * (1.0 + rng.uniform(-5e-5, 5e-5))
        valid_claim = NumericClaim(
            claim_id=f"ok-{idx}",
            statement="Verified figure",
            value=jittered,
            unit=unit,
            period=period,
            report_id=report_id,
            revision_id=revision_id,
        )
        ok_decision = reviewer.review([valid_claim], [evidence])
        assert ok_decision.verdict == "pass"
        assert ok_decision.accepted_claims == (f"ok-{idx}",)

        # Fabricated drift (>= 1%) must be rejected.
        drift_factor = 1.0 + rng.choice([-1, 1]) * rng.uniform(0.02, 0.5)
        drifted_claim = NumericClaim(
            claim_id=f"bad-{idx}",
            statement="Drifted figure",
            value=truth * drift_factor,
            unit=unit,
            period=period,
            report_id=report_id,
            revision_id=revision_id,
        )
        bad_decision = reviewer.review([drifted_claim], [evidence])
        assert bad_decision.verdict == "reject"
        assert bad_decision.unsupported_claims == (f"bad-{idx}",)
        assert bad_decision.violations

        # Provenance mismatch (different period/revision) must also reject.
        wrong_period = NumericClaim(
            claim_id=f"wrong-p-{idx}",
            statement="Cross-period leak",
            value=truth,
            unit=unit,
            period="1999-Q1",
            report_id=report_id,
            revision_id=revision_id,
        )
        assert reviewer.review([wrong_period], [evidence]).verdict == "reject"
