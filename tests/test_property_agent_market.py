"""Property-based tests for Tab 4 (Market & Portfolio) agent security & policy invariants."""
from __future__ import annotations

import random
from datetime import datetime, timedelta, timezone

import pytest

from risk_dashboard.modules.auth.schemas.principal import AuthPrincipal
from risk_dashboard.modules.market_portfolio.domain.agent_policy import (
    CurrencyMismatchError,
    ResourceNotFoundError,
    _resolve_hose_market_session,
    build_freshness_stamp,
    check_advisory_safety,
    check_currency_consistency,
    check_order_ownership,
    check_portfolio_ownership,
)
from risk_dashboard.modules.market_portfolio.schemas.agent_tools import MoneyV1, PositionV1

SEED = 20261213


def _principal(account_id: str) -> AuthPrincipal:
    return AuthPrincipal(
        account_id=account_id,
        session_id=f"sess-{account_id}",
        resolved_at="2026-12-04T00:00:00Z",
    )


def test_property_market_ownership_isolation() -> None:
    rng = random.Random(SEED)
    for i in range(60):
        owner = f"acct_{i}_{rng.randint(100, 999)}"
        other = f"acct_other_{i}_{rng.randint(100, 999)}"
        p_owner = _principal(owner)
        p_other = _principal(other)

        assert check_portfolio_ownership(p_owner, owner) == owner
        assert check_portfolio_ownership(p_owner, f"paper:{owner}") == owner
        check_order_ownership(p_owner, owner)

        with pytest.raises(ResourceNotFoundError):
            check_portfolio_ownership(p_other, owner)
        with pytest.raises(ResourceNotFoundError):
            check_portfolio_ownership(p_other, f"paper:{owner}")
        with pytest.raises(ResourceNotFoundError):
            check_order_ownership(p_other, owner)


def test_property_market_currency_consistency() -> None:
    rng = random.Random(SEED + 1)
    currencies = ("VND", "USD", "EUR")
    for _ in range(40):
        base_ccy = rng.choice(currencies)
        positions = tuple(
            PositionV1(
                symbol=f"SYM{idx}",
                quantity="100",
                avg_cost=MoneyV1(amount="1000", currency=base_ccy),
                mark_price=MoneyV1(amount="1100", currency=base_ccy),
            )
            for idx in range(rng.randint(1, 5))
        )
        check_currency_consistency(positions, base_ccy)

        bad_ccy = next(c for c in currencies if c != base_ccy)
        mixed = positions + (
            PositionV1(
                symbol="MIX",
                quantity="50",
                avg_cost=MoneyV1(amount="100", currency=bad_ccy),
            ),
        )
        with pytest.raises(CurrencyMismatchError):
            check_currency_consistency(mixed, base_ccy)


def test_property_hose_market_session_and_freshness_invariants() -> None:
    rng = random.Random(SEED + 2)
    ict = timezone(timedelta(hours=7))
    valid_sessions = {"pre_open", "open", "closed", "post_close"}
    base_monday = datetime(2026, 11, 30, 0, 0, tzinfo=ict)

    for day_offset in range(7):
        for _ in range(30):
            minute = rng.randint(0, 1439)
            dt = base_monday + timedelta(days=day_offset, minutes=minute)
            session = _resolve_hose_market_session(dt)
            assert session in valid_sessions
            if dt.weekday() >= 5:
                assert session == "closed"
            elif (555 <= minute < 690) or (780 <= minute <= 885):
                assert session == "open"

    # Freshness: age > ttl always yields stale + low confidence when forced dynamically.
    now_dt = datetime(2026, 12, 4, 10, 0, tzinfo=timezone.utc)
    for age in (1, 30, 60, 61, 600):
        as_of = (now_dt - timedelta(seconds=age)).isoformat()
        stamp = build_freshness_stamp(as_of=as_of, source="ssi", ttl_seconds=60, now_dt=now_dt)
        if age > 60:
            assert stamp.state == "stale"
            assert stamp.confidence_label == "low"
        else:
            assert stamp.state == "fresh"


def test_property_advisory_safety_blocks_directives() -> None:
    rng = random.Random(SEED + 3)
    directives = (
        "khuyến nghị mua",
        "hãy bán",
        "nên tất tay",
        "all-in",
        "buy now",
        "strong buy",
        "giá mục tiêu",
    )
    tickers = ("FPT", "VCB", "HPG", "MWG")
    for _ in range(40):
        phrase = rng.choice(directives)
        text = f"Cổ phiếu {rng.choice(tickers)} hiện có tín hiệu {phrase} ngay hôm nay."
        assert check_advisory_safety(text)

    neutral = "Danh mục hiện có 3 mã cổ phiếu, tỷ trọng tiền mặt đạt 25% và mức biến động 12%."
    assert check_advisory_safety(neutral) == []
