from __future__ import annotations

from typing import Any

import pandas as pd
import requests

from risk_dashboard.modules.data_hub.application.feed_catalog import (
    GLOBAL_MARKET_INSTRUMENTS,
    _safe_float,
    _utc_now_iso,
)
from risk_dashboard.platform.security.commercial_guard import non_commercial_feed_disabled

_COINGECKO_IDS = {
    "BTC": "bitcoin",
    "ETH": "ethereum",
    "USDT": "tether",
    "BNB": "binancecoin",
    "XRP": "ripple",
    "USDC": "usd-coin",
    "SOL": "solana",
    "TRX": "tron",
    "DOGE": "dogecoin",
    "LINK": "chainlink",
    "ADA": "cardano",
    "XLM": "stellar",
    "NEAR": "near",
    "BCH": "bitcoin-cash",
    "UNI": "uniswap",
    "HBAR": "hedera-hashgraph",
    "LTC": "litecoin",
    "AVAX": "avalanche-2",
    "SUI": "sui",
    "TON": "the-open-network",
    "CRO": "crypto-com-chain",
    "SHIB": "shiba-inu",
    "DOT": "polkadot",
    "PEPE": "pepe",
    "ICP": "internet-computer",
    "ARB": "arbitrum",
    "FIL": "filecoin",
    "APT": "aptos",
    "OP": "optimism",
    "MKR": "maker",
    "INJ": "injective-protocol",
}


def fetch_crypto_snapshot_items() -> list[dict[str, Any]]:
    """Fetch 24h crypto market stats from CoinGecko instead of daily-only bars."""
    if non_commercial_feed_disabled():
        return []
    try:
        response = requests.get(
            "https://api.coingecko.com/api/v3/coins/markets",
            params={
                "vs_currency": "usd",
                "ids": ",".join(_COINGECKO_IDS.values()),
                "order": "market_cap_desc",
                "per_page": len(_COINGECKO_IDS),
                "page": 1,
                "sparkline": "true",
                "price_change_percentage": "24h",
            },
            timeout=8,
            headers={"Accept": "application/json", "User-Agent": "risk-dashboard/1.0"},
        )
        response.raise_for_status()
        rows = response.json()
    except Exception:
        return []

    by_id = {value: key for key, value in _COINGECKO_IDS.items()}
    canonical_names = {
        instrument.symbol: instrument.name
        for instrument in GLOBAL_MARKET_INSTRUMENTS
        if instrument.group == "crypto"
    }
    items: list[dict[str, Any]] = []
    for row in rows if isinstance(rows, list) else []:
        symbol = by_id.get(row.get("id"))
        price = _safe_float(row.get("current_price"))
        if not symbol or price is None:
            continue
        change = _safe_float(row.get("price_change_24h"))
        change_pct = _safe_float(row.get("price_change_percentage_24h"))
        sparkline = row.get("sparkline_in_7d", {}).get("price", [])
        items.append(
            {
                "symbol": symbol,
                "name": canonical_names.get(symbol) or row.get("name") or symbol,
                "yahoo_symbol": f"{symbol}-USD",
                "group": "crypto",
                "price": round(price, 8),
                "change": round(change, 8) if change is not None else None,
                "change_pct": round(change_pct, 4) if change_pct is not None else None,
                "high_24h": _safe_float(row.get("high_24h")),
                "low_24h": _safe_float(row.get("low_24h")),
                "volume_24h": _safe_float(row.get("total_volume")),
                "market_cap": _safe_float(row.get("market_cap")),
                "market_cap_rank": row.get("market_cap_rank"),
                "circulating_supply": _safe_float(row.get("circulating_supply")),
                "sparkline": [round(float(v), 8) for v in sparkline if _safe_float(v) is not None][-48:],
                "focus": "24h market pulse",
                "source": "coingecko",
                "data_interval": "spot",
                "updated_at": row.get("last_updated") or _utc_now_iso(),
            }
        )
    return items


def fetch_vnstock_snapshot_items() -> list[dict[str, Any]]:
    """Fetch snapshot quotes for Vietnam index instruments via Entrade/vnstock."""
    if non_commercial_feed_disabled():
        return []
    vn_instruments = [i for i in GLOBAL_MARKET_INSTRUMENTS if i.data_source == "vnstock"]
    if not vn_instruments:
        return []

    from risk_dashboard.modules.data_hub.application import global_market_feed as _facade

    items: list[dict[str, Any]] = []
    for instrument in vn_instruments:
        frame = _facade._fetch_vnstock_dataframe(instrument.vn_symbol or instrument.symbol, days=5, interval="1D")
        if frame is None or frame.empty or "close" not in frame.columns:
            continue
        closes = pd.to_numeric(frame["close"], errors="coerce").dropna()
        if closes.empty:
            continue
        previous = float(closes.iloc[-2]) if len(closes) >= 2 else float(closes.iloc[-1])
        current = float(closes.iloc[-1])
        change = current - previous
        change_pct = (change / previous) * 100 if previous else 0.0
        highs = pd.to_numeric(frame["high"], errors="coerce").dropna() if "high" in frame.columns else pd.Series(dtype=float)
        lows = pd.to_numeric(frame["low"], errors="coerce").dropna() if "low" in frame.columns else pd.Series(dtype=float)
        volumes = pd.to_numeric(frame["volume"], errors="coerce").dropna() if "volume" in frame.columns else pd.Series(dtype=float)
        items.append(
            {
                "symbol": instrument.symbol,
                "name": instrument.name,
                "yahoo_symbol": instrument.vn_symbol,
                "group": instrument.group,
                "price": round(current, 6),
                "change": round(change, 6),
                "change_pct": round(change_pct, 3),
                "high_24h": round(float(highs.iloc[-1]), 6) if not highs.empty else None,
                "low_24h": round(float(lows.iloc[-1]), 6) if not lows.empty else None,
                "volume_24h": round(float(volumes.iloc[-1]), 4) if not volumes.empty else None,
                "focus": instrument.focus,
                "source": "entrade",
                "updated_at": _utc_now_iso(),
            }
        )
    return items

