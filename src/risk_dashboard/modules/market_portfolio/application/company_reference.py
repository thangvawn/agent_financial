"""Public company facts for the research workspace, keyed by listing venue and ticker."""
from __future__ import annotations

from functools import lru_cache
import json
from pathlib import Path
import threading
from time import monotonic

from bs4 import BeautifulSoup
import requests

from risk_dashboard.platform.security.commercial_guard import non_commercial_feed_disabled

_locks = [threading.Lock() for _ in range(16)]
_pages = {}


@lru_cache(maxsize=2)
def _listings(filename: Path, mtime: int):
    data = json.loads(filename.read_text())
    return {row["symbol"]: row for row in data.get("tickers", []) if row.get("symbol")}


def listed_company(folder, symbol):
    path = folder / "universe.json"
    try:
        return _listings(path, path.stat().st_mtime_ns).get(symbol, {})
    except (OSError, ValueError):
        return {}


def _read_page(symbol, venue, url):
    response = requests.get(url, timeout=(3, 5))
    response.raise_for_status()
    page = BeautifulSoup(response.content, "html.parser")
    fields, officers = {}, []
    if f"{venue}:{symbol}".upper() not in page.title.get_text(strip=True).upper():
        return {}, []
    for table in page.select("table"):
        rows = table.select("tr")
        if not rows:
            continue
        headers = [th.get_text(strip=True) for th in rows[0].select("th")]
        for row in rows:
            cells = row.select("td")
            if len(cells) == 1 and cells[0].get_text(" ", strip=True).startswith("Address:"):
                fields["address"] = cells[0].get_text(" ", strip=True).removeprefix("Address:").strip()
            if len(cells) != 2:
                continue
            key, value = (cell.get_text(" ", strip=True) for cell in cells)
            if headers == ["Name", "Position"] and key and value:
                officers.append({"name": key, "position": value})
                continue
            field = {"Address": "address", "Phone": "phone", "Website": "website",
                     "Industry": "industry", "CEO": "ceo_name"}.get(key.rstrip(":"))
            if field:
                link = cells[1].select_one("a[href]") if field == "website" else None
                fields[field] = link["href"] if link else value
    return fields, officers


def company_page(symbol, exchange):
    venue = {"HOSE": "hose", "HSX": "hose", "HNX": "hnx", "UPCOM": "upcom"}.get(exchange)
    if not venue or non_commercial_feed_disabled():
        return {}, []
    url = f"https://stockanalysis.com/quote/{venue}/{symbol}/company/"
    with _locks[hash(url) % len(_locks)]:
        entry = _pages.get(url)
        if entry and monotonic() < entry[0]:
            return entry[1]
        try:
            profile, officers = _read_page(symbol, venue, url)
        except (requests.RequestException, ValueError, AttributeError):
            profile, officers = {}, []
        if profile or officers:
            profile.update(source="stockanalysis", source_url=url)
            for officer in officers:
                officer["source_url"] = url
        result = profile, officers
        if len(_pages) >= 512:
            _pages.pop(next(iter(_pages)), None)
        _pages[url] = (monotonic() + (3600 if profile or officers else 60), result)
        return result
