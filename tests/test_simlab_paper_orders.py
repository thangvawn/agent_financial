"""Exercise the same paper account used by the chart ticket. Use the isolated DB runner."""
from concurrent.futures import ThreadPoolExecutor
from uuid import uuid4

import pytest

from risk_dashboard.modules.market_portfolio.application import services
from risk_dashboard.modules.market_portfolio.domain.entities import STARTING_CASH
from risk_dashboard.platform.database import apply_migrations, open_app_state_db


@pytest.fixture
def desk(monkeypatch):
    with open_app_state_db() as conn:
        apply_migrations(conn)
    prices = {"FPT": 100.0}
    monkeypatch.setattr(services, "quote_last_price", prices.get)
    monkeypatch.setattr(services, "quote_map", lambda symbols: {s: prices[s] for s in symbols if s in prices})
    return services.MarketPortfolioService(), prices, str(uuid4())


def place(svc, owner, *, side="BUY", limit=None, key=None, size=10):
    return svc.place_order(session_id=owner, symbol="FPT", side=side, order_type="MP" if limit is None else "LO",
                           quantity=size, limit_price=limit, client_order_id=key)


def test_working_limit_matches_once_and_cannot_cross_accounts(desk):
    svc, prices, owner = desk
    order = place(svc, owner, limit=95)
    assert order["status"] == "OPEN"
    with pytest.raises(LookupError):
        svc.recheck_order("another-account", order["order_id"])
    assert svc.check_symbol_orders(owner, "FPT") == {"filled": 0, "blocked": 0}
    prices["FPT"] = 92
    with ThreadPoolExecutor(max_workers=2) as pool:
        results = list(pool.map(lambda _: svc.check_symbol_orders(owner, "FPT"), range(2)))
    assert sum(r["filled"] for r in results) == 1
    assert svc.recheck_order(owner, order["order_id"])["filled_price"] == 92
    portfolio = svc.portfolio_summary(owner)
    assert portfolio["positions"][0]["quantity"] == 10
    assert portfolio["cash_balance"] == STARTING_CASH - 920
    prices["FPT"] = 108
    assert svc.portfolio_summary(owner)["unrealized_pnl"] == 160
    place(svc, owner, side="SELL", size=4)
    portfolio = svc.portfolio_summary(owner)
    assert (portfolio["realized_pnl"], portfolio["unrealized_pnl"], portfolio["total_pnl"]) == (64, 96, 160)


def test_cancel_limit_and_retry_market_submission(desk):
    svc, prices, owner = desk
    key = uuid4()
    with ThreadPoolExecutor(max_workers=2) as pool:
        orders = list(pool.map(lambda _: place(svc, owner, key=key), range(2)))
    assert orders[0] == orders[1]
    assert svc.portfolio_summary(owner)["cash_balance"] == STARTING_CASH - 1000
    with pytest.raises(ValueError):
        place(svc, owner, size=11, key=key)
    order = place(svc, owner, side="SELL", limit=120)
    assert svc.cancel_order(owner, order["order_id"])["status"] == "CANCELLED"
    prices["FPT"] = 130
    assert svc.check_symbol_orders(owner, "FPT")["filled"] == 0
    assert svc.portfolio_summary(owner)["positions"][0]["quantity"] == 10
    with pytest.raises(ValueError):
        place(svc, owner, side="SELL", limit=135, size=20)
