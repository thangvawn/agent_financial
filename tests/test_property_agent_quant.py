"""Property-based tests for Tab 3 (Simulation Lab / Quant) OfficeRuleSpec invariants."""
from __future__ import annotations

import random

import pytest
from pydantic import ValidationError

from risk_dashboard.modules.pro_lab.autoquant.office_rule_spec import (
    OPS,
    Condition,
    OfficeRuleSpec,
    Operand,
)

SEED = 20261212


def _random_indicator(rng: random.Random) -> Operand:
    kind = rng.choice(["rsi", "ema", "sma", "volume_sma"])
    period = float(rng.randint(2, 200))
    return Operand(kind=kind, value=period)


def test_property_office_rule_spec_json_round_trip_and_render() -> None:
    rng = random.Random(SEED)
    threshold_ops = ("above", "below", "at_least", "at_most")
    cross_ops = ("cross_up", "cross_down")

    for i in range(60):
        p_fast = rng.randint(2, 50)
        p_slow = rng.randint(p_fast + 1, 200)
        entry_op = rng.choice(cross_ops)
        exit_op = rng.choice(threshold_ops)
        spec = OfficeRuleSpec(
            name=f"Strat {i}",
            entry=[
                Condition(
                    left=Operand(kind="ema", value=float(p_fast)),
                    op=entry_op,
                    right=Operand(kind="ema", value=float(p_slow)),
                )
            ],
            exit=[
                Condition(
                    left=Operand(kind="rsi", value=14.0),
                    op=exit_op,
                    right=Operand(kind="number", value=float(rng.randint(55, 85))),
                )
            ],
            exit_join=rng.choice(["and", "or"]),
            size_pct=round(rng.uniform(5.0, 100.0), 2),
            assumptions="Giả định kiểm định ngoài mẫu.",
        )

        # JSON round-trip preserves exact model and rendered rule output.
        reloaded = OfficeRuleSpec.model_validate_json(spec.model_dump_json())
        assert reloaded == spec
        rendered = reloaded.rule("")
        expected_dsl_op = OPS[entry_op][0]
        assert expected_dsl_op in rendered["code"]
        assert OPS[exit_op][0] in rendered["code"]
        assert f"ema(market.close, {p_fast})" in rendered["code"]
        assert f"ema(market.close, {p_slow})" in rendered["code"]


def test_property_office_rule_rejects_invalid_periods_and_identity_conditions() -> None:
    rng = random.Random(SEED + 1)
    for kind in ("rsi", "ema", "sma", "volume_sma"):
        for bad_period in (0, 1, -rng.randint(1, 50), rng.randint(201, 500), 14.5):
            with pytest.raises(ValidationError):
                Operand(kind=kind, value=bad_period)

    for _ in range(30):
        ind = _random_indicator(rng)
        with pytest.raises(ValidationError):
            Condition(left=ind, op=rng.choice(list(OPS)), right=ind)
        with pytest.raises(ValidationError):
            Condition(
                left=Operand(kind="number", value=rng.uniform(1.0, 100.0)),
                op="above",
                right=ind,
            )


def test_property_office_rule_preserves_crossover_and_forbids_entry_pnl() -> None:
    rng = random.Random(SEED + 2)
    for p_fast in (5, 9, 12, 20):
        p_slow = p_fast + rng.randint(10, 80)
        # Excerpt asks for "cat len" (cross_up), but spec downgrades to "above" -> rejected.
        downgraded = OfficeRuleSpec(
            name="Downgraded",
            entry=[
                Condition(
                    left=Operand(kind="ema", value=float(p_fast)),
                    op="above",
                    right=Operand(kind="ema", value=float(p_slow)),
                )
            ],
            exit=[
                Condition(
                    left=Operand(kind="rsi", value=14.0),
                    op="above",
                    right=Operand(kind="number", value=70.0),
                )
            ],
            exit_join="or",
            size_pct=50.0,
            assumptions="Check crossover fidelity.",
        )
        with pytest.raises(ValueError, match="giao cắt"):
            downgraded.rule(f"ema {p_fast} cat len ema {p_slow}")

        # Entry referencing gain/loss on an unopened position must be rejected.
        entry_pnl = OfficeRuleSpec(
            name="EntryPnL",
            entry=[
                Condition(
                    left=Operand(kind=rng.choice(["gain", "loss"])),
                    op="at_least",
                    right=Operand(kind="number", value=5.0),
                )
            ],
            exit=[
                Condition(
                    left=Operand(kind="close"),
                    op="below",
                    right=Operand(kind="sma", value=20.0),
                )
            ],
            exit_join="and",
            size_pct=25.0,
            assumptions="Invalid entry PnL.",
        )
        with pytest.raises(ValueError, match="vị thế chưa mở"):
            entry_pnl.rule("")
