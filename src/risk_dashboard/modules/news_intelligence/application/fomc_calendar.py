"""Public FOMC meeting dates for the calendar when the wider feed is unavailable."""
from __future__ import annotations

import calendar
import re
import threading
from datetime import date, datetime, timedelta, timezone
from time import monotonic

import httpx
from bs4 import BeautifulSoup

URL = "https://www.federalreserve.gov/monetarypolicy/fomccalendars.htm"
_lock = threading.Lock()
_dates: tuple[date, ...] = ()
_updated = None
_expires = 0.0
_stale = False
_MONTH = {name.lower(): i for i, name in enumerate(calendar.month_name) if i}
_MONTH.update({name.lower(): i for i, name in enumerate(calendar.month_abbr) if i})


def meeting_end_dates(html):
    soup = BeautifulSoup(html, "html.parser")
    meetings = set()
    for row in soup.select(".fomc-meeting"):
        head = row.find_previous(class_="panel-heading")
        month = row.select_one(".fomc-meeting__month")
        day = row.select_one(".fomc-meeting__date")
        if not (head and month and day):
            continue
        year = re.search(r"(20\d\d) FOMC Meetings", head.get_text(" ", strip=True))
        months = re.findall(r"[A-Za-z]+", month.get_text(" ", strip=True).lower())
        dates = re.findall(r"\d{1,2}", day.get_text(" ", strip=True))
        if year and months and dates and months[-1] in _MONTH:
            meetings.add(date(int(year[1]), _MONTH[months[-1]], int(dates[-1])))
    if not meetings:
        raise ValueError("No FOMC meeting dates in published calendar")
    return tuple(sorted(meetings))


def get_fomc_window(days):
    global _dates, _updated, _expires, _stale
    today = datetime.now(timezone.utc).date()
    end = today + timedelta(days=days)
    with _lock:
        if monotonic() >= _expires:
            try:
                response = httpx.get(URL, timeout=5)
                response.raise_for_status()
                _dates = meeting_end_dates(response.text)
                _updated = datetime.now(timezone.utc).isoformat()
                _stale = False
                _expires = monotonic() + 21600
            except (httpx.HTTPError, ValueError):
                _stale = True
                _expires = monotonic() + 120
        if not _dates or _dates[-1] < end:
            return None
        events = [{"date": d.isoformat(), "time": None, "country": "US",
                   "event": "Kết thúc cuộc họp FOMC", "impact": None}
                  for d in _dates if today <= d <= end]
        return {"from": today.isoformat(), "to": end.isoformat(), "events": events,
                "event_count": len(events), "source": "Federal Reserve", "source_url": URL,
                "updated_at": _updated, "stale": _stale}
