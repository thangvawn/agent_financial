from __future__ import annotations

import logging
import time
from datetime import date, timedelta

import pandas as pd
import requests

from risk_dashboard.modules.data_hub.application.feed_catalog import _VN_INDICES

logger = logging.getLogger(__name__)

_ENTRADE_INDEX_MAP = {
    "VNINDEX": "VNINDEX",
    "VN-INDEX": "VNINDEX",
    "VN30": "VN30",
    "HNXINDEX": "HNX",
    "HNX-INDEX": "HNX",
    "HNX": "HNX",
    "HNXINDEX30": "HNX30",
    "UPCOMINDEX": "UPCOM",
    "UPCOM-INDEX": "UPCOM",
    "UPCOM": "UPCOM",
    "VN100": "VN100",
}

_ENTRADE_RES_MAP = {
    "1m": "1",
    "5m": "5",
    "15m": "15",
    "30m": "30",
    "1h": "1H",
    "1H": "1H",
    "4h": "1H",
    "4H": "1H",
    "1d": "1D",
    "1D": "1D",
    "1wk": "1W",
    "1w": "1W",
    "1W": "1W",
    "1mo": "1W",
    "1M": "1W",
    "1y": "1W",
}

_ENTRADE_MAX_DAYS = {
    "1": 90,
    "5": 240,
    "15": 450,
    "30": 900,
    "1H": 3650,
    "1D": 15000,
    "1W": 15000,
}


def _fetch_entrade_ohlcv(symbol: str, *, days: int = 5, interval: str = "1D") -> pd.DataFrame | None:
    """Fetch VN index or stock OHLCV from Entrade (DNSE) chart REST API."""
    sym_clean = symbol.upper().strip()
    is_index = sym_clean in _ENTRADE_INDEX_MAP
    entrade_sym = _ENTRADE_INDEX_MAP.get(sym_clean, sym_clean)
    endpoint = "index" if is_index else "stock"
    resolution = _ENTRADE_RES_MAP.get(interval, _ENTRADE_RES_MAP.get(interval.lower(), "1D"))
    now = int(time.time())
    effective_days = min(max(days, 5), _ENTRADE_MAX_DAYS.get(resolution, 10000))
    start = now - effective_days * 86400
    url = (
        f"https://services.entrade.com.vn/chart-api/v2/ohlcs/{endpoint}"
        f"?resolution={resolution}&symbol={entrade_sym}&from={start}&to={now}"
    )
    try:
        resp = requests.get(
            url,
            headers={"User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36"},
            timeout=8,
        )
        if resp.status_code != 200:
            return None
        data = resp.json()
        t = data.get("t", [])
        c = data.get("c", [])
        if not t or not c:
            return None
        return pd.DataFrame(
            {
                "time": pd.to_datetime(t, unit="s"),
                "open": data.get("o", c),
                "high": data.get("h", c),
                "low": data.get("l", c),
                "close": c,
                "volume": data.get("v", [0.0] * len(t)),
            }
        )
    except Exception as exc:
        logger.debug("Entrade OHLCV fetch failed for %s: %s", symbol, exc)
        return None


def _fetch_vci_dataframe(
    symbol: str,
    *,
    days: int,
    interval: str,
    block_rate_limit: bool = True,
) -> pd.DataFrame | None:
    """Fetch VN OHLCV from vnstock VCI source while respecting rate limits."""
    from risk_dashboard.modules.data_hub.application import global_market_feed as _facade

    limiter = _facade._VNSTOCK_RATE_LIMITER
    if block_rate_limit:
        limiter.acquire()
    elif not limiter.try_acquire():
        return None

    end = date.today()
    start_s = (end - timedelta(days=max(days, 5))).isoformat()
    end_s = end.isoformat()
    try:
        with _facade._vnstock_safe():
            try:
                from vnstock import Quote  # type: ignore

                frame = Quote(symbol=symbol, source="VCI").history(start=start_s, end=end_s, interval=interval)
                if isinstance(frame, pd.DataFrame) and not frame.empty:
                    return frame
            except Exception:
                pass
            try:
                from vnstock import Vnstock  # type: ignore

                stock = Vnstock().stock(symbol=symbol, source="VCI")
                frame = stock.quote.history(start=start_s, end=end_s, interval=interval)
                if isinstance(frame, pd.DataFrame) and not frame.empty:
                    return frame
            except Exception:
                pass
    except _facade._VnstockRateExceeded:
        return None
    return None


def _fetch_vnstock_dataframe(symbol: str, *, days: int, interval: str) -> pd.DataFrame | None:
    """Fetch VN OHLCV using full-depth VCI for max-span daily stocks and Entrade fast feed."""
    sym_upper = symbol.upper().strip()
    entrade_frame = _fetch_entrade_ohlcv(symbol, days=days, interval=interval)
    if days >= 4000 and interval == "1D" and sym_upper not in _VN_INDICES:
        vci_frame = _fetch_vci_dataframe(symbol, days=days, interval=interval, block_rate_limit=False)
        if vci_frame is not None and not vci_frame.empty:
            if entrade_frame is None or len(vci_frame) >= len(entrade_frame):
                return vci_frame
    if entrade_frame is not None and not entrade_frame.empty:
        return entrade_frame
    return _fetch_vci_dataframe(symbol, days=days, interval=interval, block_rate_limit=True)

