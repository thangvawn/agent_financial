from datetime import date
from unittest.mock import Mock

import pytest
import requests

from risk_dashboard.modules.data_hub.infrastructure import vn_previous_board as eod

CUTOFF = date(2020, 12, 14)  # Monday
DAY = "2020-12-11"
LISTINGS = [
    {"symbol": "FPT", "exchange": "HOSE", "name": "FPT"},
    {"symbol": "SHS", "exchange": "HNX"},
]


def row(symbol="FPT", exchange="HOSE", **overrides):
    return {
        "code": symbol,
        "floor": exchange,
        "time": "15:12:06",
        "date": DAY,
        "close": 48.3,
        "basicPrice": 47.4,
        "change": 0.9,
        "pctChange": 1.8987,
        "nmVolume": 9856400,
        "nmValue": 472654435000,
        "adClose": 42,
        "ptVolume": 500,
        "ptValue": 9000000,
        **overrides,
    }


def page(rows, **overrides):
    return {
        "currentPage": 1,
        "totalPages": 1,
        "totalElements": len(rows),
        "data": rows,
        **overrides,
    }


def mock_provider(monkeypatch, *pages):
    monkeypatch.delenv("COMMERCIAL_DATA_ONLY", raising=False)
    monkeypatch.delenv("DISABLE_NON_COMMERCIAL_FEEDS", raising=False)
    responses = [Mock(status_code=200, json=Mock(return_value=p)) for p in pages]
    get = Mock(side_effect=responses)
    monkeypatch.setattr(eod.requests, "get", get)
    return get


def test_single_completed_session_units_and_nulls(monkeypatch):
    rows = [
        row("ETF", "HOSE", time="15:20:00"),
        row("SHS", "HNX", nmVolume=0, nmValue=None, time="15:12:09", change=None, pctChange=None),
        row(open=47.2, low=47.1, ceilingPrice=50.7),
    ]
    get = mock_provider(monkeypatch, page([{"date": DAY}]), page(rows))
    board = eod.fetch_previous_traded_board(LISTINGS, CUTOFF)
    assert {k: v for k, v in board.items() if k != "items"} == {
        "count": 2,
        "freshness": "stale",
        "source": "vndirect_eod",
        "as_of": DAY + "T08:12:09+00:00",
        "trading_date": DAY,
    }
    fpt, shs = board["items"]
    assert fpt == {
        "symbol": "FPT",
        "exchange": "HOSE",
        "name": "FPT",
        "price": 48300,
        "ref_price": 47400,
        "ceiling": 50700,
        "floor": None,
        "open": 47200,
        "high": None,
        "low": 47100,
        "change": 900,
        "change_pct": 1.8987,
        "volume": 9856400,
        "value": 472654435000,
        "match_vol": None,
        "source": "vndirect_eod",
    }
    assert shs["volume"] == 0
    assert shs["value"] is shs["change"] is shs["change_pct"] is None
    assert [c.kwargs["params"] for c in get.call_args_list] == [
        {"q": "date:lt:2020-12-14~type:stock", "size": 1, "sort": "date:desc"},
        {"q": "date:" + DAY, "size": 2500},
    ]
    for call in get.call_args_list:
        assert call.args == ("https://api-finfo.vndirect.com.vn/v4/stock_prices",)
        assert call.kwargs["allow_redirects"] is False
        assert all(0 < seconds <= 15 for seconds in call.kwargs["timeout"])


@pytest.mark.parametrize(
    "recent",
    [
        [],
        [{"date": "2020-11-20"}],
        [{"date": "2020-12-14"}],
        [{"date": "2020-12-15"}],
        [{"date": "bad"}],
        [None],
    ],
)
def test_discovery_rejects_unverified_dates_without_paging(monkeypatch, recent):
    get = mock_provider(monkeypatch, page(recent))
    assert eod.fetch_previous_traded_board(LISTINGS, CUTOFF) == {}
    assert get.call_count == 1


@pytest.mark.parametrize(
    "day_page",
    [
        page([row()], totalPages=2),
        page([row()], currentPage=2),
        page([row()], totalElements=12),
        page([row()]),
        page([row(), row("SHS", "UPCOM")]),
        page([row(), row("SHS", "HNX"), row()]),
        page([row(), row("SHS", "HNX", date="2020-12-10")]),
        page([row(), row("SHS", "HNX", time=None)]),
        page([row(), row("SHS", "HNX", close=float("nan"))]),
        page([row(nmValue=float("inf")), row("SHS", "HNX")]),
        page([row(change=9), row("SHS", "HNX")]),
        page([row(pctChange=-1), row("SHS", "HNX")]),
        page([row(nmVolume=0), row("SHS", "HNX", nmVolume=None)]),
        [None],
    ],
)
def test_rejects_incomplete_mixed_or_unusable_board(monkeypatch, day_page):
    get = mock_provider(monkeypatch, page([{"date": DAY}]), day_page)
    assert eod.fetch_previous_traded_board(LISTINGS, CUTOFF) == {}
    assert get.call_count == 2


def test_disabled_provider_and_timeout(monkeypatch):
    get = mock_provider(monkeypatch)
    monkeypatch.setenv("COMMERCIAL_DATA_ONLY", "1")
    assert eod.fetch_previous_traded_board(LISTINGS, CUTOFF) == {}
    get.assert_not_called()
    monkeypatch.delenv("COMMERCIAL_DATA_ONLY")
    get.side_effect = requests.Timeout("fixture")
    assert eod.fetch_previous_traded_board(LISTINGS, CUTOFF) == {}
    assert get.call_count == 1
