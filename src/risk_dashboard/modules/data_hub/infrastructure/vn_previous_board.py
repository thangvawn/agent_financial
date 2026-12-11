"""Read the latest completed Vietnam session from VNDIRECT's daily prices."""

import logging
from datetime import date, datetime, time, timedelta, timezone
from math import isfinite
from zoneinfo import ZoneInfo

import requests

from risk_dashboard.platform.security.commercial_guard import non_commercial_feed_disabled

_LOG = logging.getLogger(__name__)
_URL = "https://api-finfo.vndirect.com.vn/v4/stock_prices"
_VN = ZoneInfo("Asia/Ho_Chi_Minh")
_SOURCE = "vndirect_eod"
_PAGE_SIZE = 2500
_LOOKBACK = timedelta(weeks=3)


def _page(query: str, size: int, **params) -> dict:
    response = requests.get(
        _URL,
        params={"q": query, **params, "size": size},
        timeout=(3, 10),
        headers={"Accept": "application/json", "User-Agent": "Northstar-Finance-Lab"},
        allow_redirects=False,
    )
    response.raise_for_status()
    if response.status_code != 200:
        raise ValueError("Unexpected VNDIRECT response status")
    page = response.json()
    if not isinstance(page, dict) or not isinstance(page.get("data"), list):
        raise ValueError("Missing daily price data")
    return page


def _number(row: dict, key: str, *, price=False):
    value = row.get(key)
    if value is None:
        return None
    if type(value) not in (float, int) or not isfinite(value):
        raise ValueError(f"Invalid {key}")
    if key not in ("change", "pctChange") and value < 0:
        raise ValueError(f"Negative {key}")
    return round(value * 1000) if price else value


def _item(listing: dict, row: dict) -> dict:
    prices = {
        field: _number(row, key, price=True)
        for field, key in (
            ("price", "close"),
            ("ref_price", "basicPrice"),
            ("ceiling", "ceilingPrice"),
            ("floor", "floorPrice"),
            ("open", "open"),
            ("high", "high"),
            ("low", "low"),
            ("change", "change"),
        )
    }
    if not prices["price"] or not prices["ref_price"]:
        raise ValueError("Missing closing or reference price")
    delta = prices["price"] - prices["ref_price"]
    if prices["change"] is not None and prices["change"] != delta:
        raise ValueError("Inconsistent unadjusted change")
    pct = _number(row, "pctChange")
    if pct is not None and abs(pct - 100 * delta / prices["ref_price"]) > 0.0051:
        raise ValueError("Inconsistent unadjusted percentage change")
    return {
        "symbol": listing["symbol"],
        "exchange": listing["exchange"],
        "name": listing.get("name"),
        **prices,
        "change_pct": pct,
        "volume": _number(row, "nmVolume"),
        "value": _number(row, "nmValue"),
        "match_vol": None,
        "source": _SOURCE,
    }


def fetch_previous_traded_board(universe: list[dict], before: date) -> dict:
    """Return a verified, single-session board or an empty dict when unavailable."""
    if not universe or non_commercial_feed_disabled():
        return {}
    try:
        listings = {entry["symbol"]: entry for entry in universe}
        if len(listings) != len(universe) or len(listings) > _PAGE_SIZE:
            return {}
        cutoff = min(before, datetime.now(_VN).date())
        recent = _page(f"date:lt:{cutoff.isoformat()}~type:stock", 1, sort="date:desc")["data"]
        if len(recent) != 1:
            return {}
        session = date.fromisoformat(recent[0]["date"])
        if not cutoff - _LOOKBACK <= session < cutoff:
            return {}

        day = session.isoformat()
        page = _page(f"date:{day}", _PAGE_SIZE)
        rows = page["data"]
        if (
            page.get("currentPage") != 1
            or page.get("totalPages") != 1
            or page.get("totalElements") != len(rows)
            or len(rows) > _PAGE_SIZE
        ):
            return {}
        items = {}
        times = []
        for row in rows:
            if row["date"] != day:
                return {}
            symbol = row["code"]
            if symbol not in listings:
                continue
            listing = listings[symbol]
            if (
                symbol in items
                or not listing.get("exchange")
                or row["floor"] != listing["exchange"]
            ):
                return {}
            local_time = time.fromisoformat(row["time"])
            if local_time.tzinfo is not None:
                return {}
            times.append(local_time)
            items[symbol] = _item(listing, row)
        if items.keys() != listings.keys() or not any(
            (r["volume"] or 0) > 0 for r in items.values()
        ):
            return {}
        as_of = datetime.combine(session, max(times), tzinfo=_VN).astimezone(timezone.utc)
        return {
            "items": [items[symbol] for symbol in sorted(items)],
            "count": len(items),
            "as_of": as_of.isoformat(),
            "trading_date": day,
            "source": _SOURCE,
            "freshness": "stale",
        }
    except (
        requests.RequestException,
        OSError,
        ValueError,
        TypeError,
        KeyError,
        OverflowError,
    ) as exc:
        _LOG.warning("Could not recover VNDIRECT daily board: %s", exc)
        return {}
