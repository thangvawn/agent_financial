from __future__ import annotations

import math

from risk_dashboard.modules.data_hub.application.vn_market_feed import VnMarketFeedProducer

_vn = VnMarketFeedProducer()


def _snapshot() -> dict:
    try:
        return _vn.snapshot()
    except (ConnectionError, TimeoutError, OSError, ValueError, KeyError):
        return {}


def _price(item: dict) -> float | None:
    raw = item.get("price")
    if raw is None:
        raw = item.get("last") or item.get("close")
    try:
        value = float(raw)
    except (TypeError, ValueError):
        return None
    return value if math.isfinite(value) and value > 0 else None


def paper_quote(symbol: str) -> dict:
    payload = _snapshot()
    symbol = symbol.strip().upper()
    item = next((row for row in payload.get("items") or [] if (row.get("symbol") or "").upper() == symbol), {})
    return {"symbol": symbol, "price": _price(item), "source": item.get("source") or payload.get("source"),
            "as_of": item.get("updated_at") or payload.get("as_of"), "freshness": payload.get("freshness")}


def quote_last_price(symbol: str) -> float | None:
    return paper_quote(symbol)["price"]


def quote_map(symbols: list[str]) -> dict[str, float]:
    wanted = {symbol.strip().upper() for symbol in symbols if symbol}
    if not wanted:
        return {}
    prices = {}
    for item in _snapshot().get("items") or []:
        symbol = (item.get("symbol") or "").upper()
        if symbol in wanted and (value := _price(item)) is not None:
            prices[symbol] = value
    return prices
