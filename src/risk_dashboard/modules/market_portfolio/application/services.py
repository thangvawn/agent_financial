from __future__ import annotations

import math
import uuid
from datetime import datetime, timezone
from typing import Any

from risk_dashboard.modules.market_portfolio.application.fill_tx import ExistingPaperOrder, apply_fill_atomic
from risk_dashboard.modules.market_portfolio.application.fills import apply_fill, resolve_fill_price
from risk_dashboard.modules.market_portfolio.application.pricing import (
    paper_quote,
    quote_last_price,
    quote_map,
)
from risk_dashboard.modules.market_portfolio.application.watchlist_quotes import (
    normalize_watchlist_symbol,
    quote_details_map,
)
from risk_dashboard.modules.market_portfolio.domain.entities import STARTING_CASH, PaperOrder
from risk_dashboard.modules.market_portfolio.infrastructure.repository import (
    MarketPortfolioRepository,
)


def _now() -> str:
    return datetime.now(timezone.utc).replace(microsecond=0).isoformat()


def _order_dict(order: PaperOrder) -> dict[str, Any]:
    return {
        "order_id": order.order_id,
        "symbol": order.symbol,
        "side": order.side,
        "order_type": order.order_type,
        "quantity": order.quantity,
        "limit_price": order.limit_price,
        "status": order.status,
        "filled_qty": order.filled_qty,
        "filled_price": order.filled_price,
        "created_at": order.created_at,
        "updated_at": order.updated_at,
        "filled_at": order.filled_at,
    }


class MarketPortfolioService:
    def __init__(self, repo: MarketPortfolioRepository | None = None) -> None:
        self.repo = repo or MarketPortfolioRepository()

    def list_watchlist(self, session_id: str) -> list[dict[str, Any]]:
        items = self.repo.list_watchlist(session_id)
        quotes = quote_details_map([i.symbol for i in items])
        return [self._watchlist_item(i, quotes.get(i.symbol, {})) for i in items]

    @staticmethod
    def _watchlist_item(item, quote: dict) -> dict[str, Any]:
        return {
            **quote,
            "item_id": item.item_id,
            "symbol": item.symbol,
            "label": item.label,
            "name": quote.get("name") or item.label,
            "price": quote.get("price"),
            "quote_status": quote.get("quote_status", "unavailable"),
            "created_at": item.created_at,
        }

    def add_watchlist(self, session_id: str, symbol: str, label: str = "") -> dict[str, Any]:
        canonical = normalize_watchlist_symbol(symbol)
        # Reuse a legacy alias already saved by this user instead of duplicating it.
        existing = next((i for i in self.repo.list_watchlist(session_id)
                         if normalize_watchlist_symbol(i.symbol) == canonical), None)
        item = self.repo.add_watchlist(session_id, existing.symbol if existing else canonical, label)
        return self._watchlist_item(item, quote_details_map([item.symbol]).get(item.symbol, {}))

    def remove_watchlist(self, session_id: str, symbol: str) -> dict[str, bool]:
        return {"removed": self.repo.remove_watchlist(session_id, symbol)}

    def list_orders(self, session_id: str) -> list[dict[str, Any]]:
        return [_order_dict(o) for o in self.repo.list_orders(session_id)]

    def place_order(
        self,
        *,
        session_id: str,
        symbol: str,
        side: str,
        order_type: str,
        quantity: float,
        limit_price: float | None,
        client_order_id: uuid.UUID | None = None,
    ) -> dict[str, Any]:
        symbol = symbol.strip().upper()
        side = side.upper()
        order_type = order_type.upper()
        if order_type == "LO" and (limit_price is None or limit_price <= 0):
            raise ValueError("LO orders require a positive limit_price.")
        order_id = str(uuid.uuid5(uuid.NAMESPACE_URL, f"paper:{session_id}:{client_order_id}")) if client_order_id else str(uuid.uuid4())

        def previous_result(saved: PaperOrder) -> dict[str, Any]:
            if (saved.symbol, saved.side, saved.order_type, saved.quantity, saved.limit_price) != (symbol, side, order_type, quantity, limit_price):
                raise ValueError("Mã yêu cầu đã được dùng cho một lệnh khác.")
            return _order_dict(saved)

        if client_order_id and (saved := self.repo.get_order(session_id, order_id)):
            return previous_result(saved)
        last = quote_last_price(symbol)
        if last is None:
            raise ValueError(f"No market price for {symbol}. Use a VN equity symbol.")
        now = _now()
        order = PaperOrder(
            order_id=order_id,
            user_id=session_id,
            symbol=symbol,
            side=side,
            order_type=order_type,
            quantity=float(quantity),
            limit_price=float(limit_price) if limit_price is not None else None,
            status="OPEN",
            filled_qty=0.0,
            filled_price=None,
            created_at=now,
            updated_at=now,
            filled_at=None,
        )
        fill_price = resolve_fill_price(order, last)
        if fill_price is not None:
            try:
                apply_fill(self.repo, order, fill_price)
            except ExistingPaperOrder:
                saved = self.repo.get_order(session_id, order_id)
                if saved is None:
                    raise ValueError("Lệnh đã thay đổi. Hãy tải lại danh mục.")
                return previous_result(saved)
        else:
            if side == "BUY" and quantity * limit_price > self.repo.ensure_account(session_id)["cash_balance"] + 1e-6:
                raise ValueError("Insufficient paper cash for this buy.")
            if side == "SELL" and not any(
                holding.symbol == symbol and holding.quantity + 1e-6 >= quantity
                for holding in self.repo.list_holdings(session_id)
            ):
                raise ValueError("Insufficient holdings for this sell.")
            self.repo.save_order(order, insert_only=True)
            if client_order_id and (saved := self.repo.get_order(session_id, order_id)):
                return previous_result(saved)
        return _order_dict(order)

    def cancel_order(self, session_id: str, order_id: str) -> dict[str, Any]:
        order = self.repo.get_order(session_id, order_id)
        if order is None:
            raise LookupError("Order not found.")
        if order.status != "OPEN":
            raise ValueError(f"Cannot cancel order in status {order.status}.")
        order.updated_at = _now()
        if not self.repo.cancel_open_order(session_id, order_id, order.updated_at):
            raise ValueError("Lệnh không còn chờ khớp.")
        order.status = "CANCELLED"
        return _order_dict(order)

    def paper_desk(self, account_id: str, symbol: str) -> dict[str, Any]:
        return {
            "quote": paper_quote(symbol),
            "portfolio": self.portfolio_summary(account_id),
            "pending": [_order_dict(order) for order in self.repo.open_orders(account_id)],
            "history": self.list_orders(account_id),
        }

    def recheck_order(self, account_id: str, order_id: str) -> dict[str, Any]:
        order = self.repo.get_order(account_id, order_id)
        if order is None:
            raise LookupError("Không tìm thấy lệnh.")
        if order.status != "OPEN":
            return _order_dict(order)
        last = quote_last_price(order.symbol)
        if last is None:
            raise ValueError(f"Chưa có giá bảng điện cho {order.symbol}.")
        self._match_pending(order, last)
        return _order_dict(order)

    @staticmethod
    def _match_pending(order: PaperOrder, last: float) -> bool:
        price = resolve_fill_price(order, last)
        if price is None:
            return False
        apply_fill_atomic(order, price, now=_now(), require_open=True)
        return True

    def check_symbol_orders(self, account_id: str, symbol: str) -> dict[str, Any]:
        orders = [o for o in self.repo.open_orders(account_id) if o.symbol == symbol]
        filled, blocked = 0, 0
        if orders:
            last = quote_last_price(symbol)
            if last is None:
                raise ValueError(f"Chưa có giá bảng điện cho {symbol}.")
            for order in orders:
                try:
                    if self._match_pending(order, last):
                        filled += 1
                except ValueError:
                    # Cash, holdings or the order status changed since it was placed.
                    blocked += 1
        return {"filled": filled, "blocked": blocked}

    def portfolio_summary(self, session_id: str) -> dict[str, Any]:
        account = self.repo.ensure_account(session_id)
        holdings = self.repo.list_holdings(session_id)
        prices = quote_map([h.symbol for h in holdings])
        positions = []
        missing_symbols = []
        market_value = 0.0
        unrealized = 0.0
        remaining_cost = 0.0
        for h in holdings:
            mark = prices.get(h.symbol)
            if not isinstance(mark, (int, float)) or not math.isfinite(mark) or mark <= 0:
                mark = None
                missing_symbols.append(h.symbol)
            mv = (mark * h.quantity) if mark is not None else None
            cost = h.avg_cost * h.quantity
            remaining_cost += cost
            upnl = (mv - cost) if mv is not None else None
            if mv is not None:
                market_value += mv
            if upnl is not None:
                unrealized += upnl
            positions.append(
                {
                    "symbol": h.symbol,
                    "quantity": h.quantity,
                    "avg_cost": round(h.avg_cost, 2),
                    "mark_price": mark,
                    "market_value": round(mv, 2) if mv is not None else None,
                    "unrealized_pnl": round(upnl, 2) if upnl is not None else None,
                    "unrealized_pnl_pct": round((upnl / cost) * 100, 2) if upnl is not None and cost else None,
                }
            )
        cash = float(account["cash_balance"])
        equity = cash + market_value if not missing_symbols else None
        return {
            "cash_balance": round(cash, 2),
            "currency": account["currency"],
            "starting_cash": STARTING_CASH,
            "market_value": round(market_value, 2) if not missing_symbols else None,
            "realized_pnl": round(cash + remaining_cost - STARTING_CASH, 2),
            "known_market_value": round(market_value, 2),
            "valuation_status": "incomplete" if missing_symbols else "complete",
            "missing_symbols": missing_symbols,
            "equity": round(equity, 2) if equity is not None else None,
            "unrealized_pnl": round(unrealized, 2) if not missing_symbols else None,
            "total_pnl": round(equity - STARTING_CASH, 2) if equity is not None else None,
            "total_pnl_pct": round(((equity - STARTING_CASH) / STARTING_CASH) * 100, 2) if equity is not None else None,
            "positions": positions,
            "updated_at": account["updated_at"],
            "disclaimer": "Educational paper trading only — not real brokerage.",
        }

    def reset_portfolio(self, session_id: str) -> dict[str, Any]:
        self.repo.reset_portfolio(session_id)
        return self.portfolio_summary(session_id)
