from risk_dashboard.modules.data_hub.infrastructure.screener_provider import join_ssi_sessions
from risk_dashboard.modules.news_intelligence.application.fomc_calendar import meeting_end_dates
from risk_dashboard.modules.market_portfolio.application.disclosed_owners import annual_disclosure
from risk_dashboard.modules.news_intelligence.api import public as news_api
from risk_dashboard.modules.news_intelligence.application import fomc_calendar


def test_ssi_joins_raw_turnover_and_adjusted_ohlc_by_date():
    raw = [{"trading_date": "2025-02-05", "close": 44000, "matched_value": 654321},
           {"trading_date": "2025-02-04", "close": 42000}]
    candles = [{"time": "2025-02-04", "close": 40.5}, {"time": "2025-02-05", "close": 42}]
    a, b = join_ssi_sessions("FPT", raw, candles)
    assert (a["close_adjusted"], b["close_adjusted"], a["matched_value"]) == (42000, 40500, 654321)
    assert b["open_adjusted"] is None


def test_fomc_source_spanning_two_months():
    days = meeting_end_dates('''<div class="panel-heading">2026 FOMC Meetings</div>
        <div class="fomc-meeting"><div class="fomc-meeting__month">April/May</div>
        <div class="fomc-meeting__date">30-1*</div></div>''')
    assert [d.isoformat() for d in days] == ["2026-05-01"]


def test_calendar_denied_falls_back_with_distinct_source(monkeypatch):
    monkeypatch.setattr(news_api, "get_finnhub_desk_snapshot", lambda **kw: {
        "enabled": True, "calendar": None, "calendar_error": "HTTP 403"})
    monkeypatch.setattr(fomc_calendar, "get_fomc_window", lambda days: {
        "source": "Federal Reserve", "events": [], "updated_at": "2026-11-27"})
    out = news_api.get_finnhub_macro_desk(False, 14, False)
    assert out["calendar"]["source"] == "Federal Reserve"
    assert out["calendar_error"] == "HTTP 403"


def test_historical_major_owners_have_provenance():
    for ticker in ("FPT", "VCB"):
        result = annual_disclosure(ticker)
        assert result["data_status"] == "historical" and result["report_year"] == 2025
        assert result["source_url"].startswith("https://")
        assert all(row["ownership_percentage"] >= 5 for row in result["shareholders"])
    assert annual_disclosure("ABC") is None
