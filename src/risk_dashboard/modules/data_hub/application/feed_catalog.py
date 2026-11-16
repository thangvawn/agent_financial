from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime, timezone
from typing import Any

import pandas as pd


@dataclass(frozen=True)
class FeedInstrument:
    """Catalog metadata for a market feed instrument."""

    symbol: str
    name: str
    yahoo_symbol: str
    group: str
    focus: str
    data_source: str = "yahoo"  # "yahoo" or "vnstock"
    vn_symbol: str = ""  # only used when data_source == "vnstock"
    category: str = ""
    unit: str = ""


GLOBAL_MARKET_INSTRUMENTS: tuple[FeedInstrument, ...] = (
    FeedInstrument("VNINDEX", "VN-Index", "", "indices", "Vietnam broad market", data_source="vnstock", vn_symbol="VNINDEX"),
    FeedInstrument("VN30", "VN30", "", "indices", "Vietnam large-cap", data_source="vnstock", vn_symbol="VN30"),
    FeedInstrument("HNXINDEX", "HNX-Index", "", "indices", "Vietnam HNX board", data_source="vnstock", vn_symbol="HNXIndex"),
    FeedInstrument("UPCOMINDEX", "UPCoM-Index", "", "indices", "Vietnam UPCOM board", data_source="vnstock", vn_symbol="UPCOMIndex"),
    FeedInstrument("SPX", "S&P 500", "^GSPC", "indices", "US large-cap breadth"),
    FeedInstrument("NDX", "Nasdaq 100", "^NDX", "indices", "US growth / tech beta"),
    FeedInstrument("RUT", "Russell 2000", "^RUT", "indices", "US small-cap risk appetite"),
    FeedInstrument("DJI", "Dow Jones Industrial Average", "^DJI", "indices", "US blue-chip breadth"),
    FeedInstrument("NASDAQ", "Nasdaq Composite", "^IXIC", "indices", "US technology breadth"),
    FeedInstrument("DAX", "DAX", "^GDAXI", "indices", "Europe growth pulse"),
    FeedInstrument("EUROSTOXX", "Euro Stoxx 50", "^STOXX50E", "indices", "Eurozone large-cap breadth"),
    FeedInstrument("CAC40", "CAC 40", "^FCHI", "indices", "France equity pulse"),
    FeedInstrument("FTSE", "FTSE 100", "^FTSE", "indices", "UK defensive mix"),
    FeedInstrument("NIKKEI", "Nikkei 225", "^N225", "indices", "Japan equity pulse"),
    FeedInstrument("HANGSENG", "Hang Seng", "^HSI", "indices", "China/HK sentiment"),
    FeedInstrument("KOSPI", "KOSPI", "^KS11", "indices", "South Korea technology cycle"),
    FeedInstrument("ASX200", "ASX 200", "^AXJO", "indices", "Australia equity pulse"),
    FeedInstrument("TSX", "S&P/TSX Composite", "^GSPTSE", "indices", "Canada equity pulse"),
    FeedInstrument("BOVESPA", "Bovespa", "^BVSP", "indices", "Brazil risk appetite"),
    FeedInstrument("NIFTY50", "NIFTY 50", "^NSEI", "indices", "India growth pulse"),
    FeedInstrument("SSEC", "Shanghai Composite", "000001.SS", "indices", "Mainland China breadth"),
    FeedInstrument("DXY", "Dollar Index", "DX-Y.NYB", "fx", "USD pressure"),
    FeedInstrument("EURUSD", "EUR/USD", "EURUSD=X", "fx", "Europe vs USD"),
    FeedInstrument("USDJPY", "USD/JPY", "JPY=X", "fx", "JPY carry stress"),
    FeedInstrument("AUDUSD", "AUD/USD", "AUDUSD=X", "fx", "Commodity FX"),
    FeedInstrument("USDCNH", "USD/CNH", "CNH=X", "fx", "China currency pressure"),
    FeedInstrument("GBPUSD", "GBP/USD", "GBPUSD=X", "fx", "UK vs USD"),
    FeedInstrument("USDCHF", "USD/CHF", "CHF=X", "fx", "Swiss franc haven"),
    FeedInstrument("USDCAD", "USD/CAD", "CAD=X", "fx", "Oil-linked currency"),
    FeedInstrument("NZDUSD", "NZD/USD", "NZDUSD=X", "fx", "New Zealand risk proxy"),
    FeedInstrument("USDHKD", "USD/HKD", "HKD=X", "fx", "Hong Kong currency regime"),
    FeedInstrument("USDMXN", "USD/MXN", "MXN=X", "fx", "Mexico carry proxy"),
    FeedInstrument("USDTRY", "USD/TRY", "TRY=X", "fx", "Turkey inflation stress"),
    FeedInstrument("USDINR", "USD/INR", "INR=X", "fx", "India currency pressure"),
    FeedInstrument("EURGBP", "EUR/GBP", "EURGBP=X", "fx", "Euro vs sterling"),
    FeedInstrument("EURJPY", "EUR/JPY", "EURJPY=X", "fx", "Euro carry cross"),
    FeedInstrument("XAU", "Gold", "GC=F", "commodities", "Safe-haven / inflation hedge", category="metals", unit="USD/oz"),
    FeedInstrument("SILVER", "Silver", "SI=F", "commodities", "Safe-haven and cyclicality", category="metals", unit="USD/oz"),
    FeedInstrument("COPPER", "Copper", "HG=F", "commodities", "Industrial cycle proxy", category="metals", unit="USD/lb"),
    FeedInstrument("PLATINUM", "Platinum", "PL=F", "commodities", "Auto and industrial demand", category="metals", unit="USD/oz"),
    FeedInstrument("PALLADIUM", "Palladium", "PA=F", "commodities", "Auto catalyst demand", category="metals", unit="USD/oz"),
    FeedInstrument("WTI", "Crude Oil WTI", "CL=F", "commodities", "Growth and energy pressure", category="energy", unit="USD/bbl"),
    FeedInstrument("BRENT", "Brent Crude", "BZ=F", "commodities", "Global oil benchmark", category="energy", unit="USD/bbl"),
    FeedInstrument("NATGAS", "Natural Gas", "NG=F", "commodities", "Power and heating demand", category="energy", unit="USD/MMBtu"),
    FeedInstrument("HEATINGOIL", "Heating Oil", "HO=F", "commodities", "Refining and winter demand", category="energy", unit="USD/gal"),
    FeedInstrument("GASOLINE", "RBOB Gasoline", "RB=F", "commodities", "US transport fuel demand", category="energy", unit="USD/gal"),
    FeedInstrument("CORN", "Corn", "ZC=F", "commodities", "Grain supply cycle", category="grains", unit="US cents/bu"),
    FeedInstrument("WHEAT", "Wheat", "ZW=F", "commodities", "Food inflation pressure", category="grains", unit="US cents/bu"),
    FeedInstrument("SOYBEAN", "Soybean", "ZS=F", "commodities", "Feed and oilseed cycle", category="grains", unit="US cents/bu"),
    FeedInstrument("OATS", "Oats", "ZO=F", "commodities", "Grain diversification", category="grains", unit="US cents/bu"),
    FeedInstrument("RICE", "Rough Rice", "ZR=F", "commodities", "Food supply cycle", category="grains", unit="USD/cwt"),
    FeedInstrument("LIVE_CATTLE", "Live Cattle", "LE=F", "commodities", "Meat and livestock cycle", category="livestock", unit="US cents/lb"),
    FeedInstrument("FEEDER_CATTLE", "Feeder Cattle", "GF=F", "commodities", "Livestock feed demand", category="livestock", unit="US cents/lb"),
    FeedInstrument("LEAN_HOGS", "Lean Hogs", "HE=F", "commodities", "Meat supply cycle", category="livestock", unit="US cents/lb"),
    FeedInstrument("SUGAR", "Sugar", "SB=F", "commodities", "Soft commodities", category="raw_materials", unit="US cents/lb"),
    FeedInstrument("COFFEE", "Coffee", "KC=F", "commodities", "Soft commodities", category="raw_materials", unit="US cents/lb"),
    FeedInstrument("COCOA", "Cocoa", "CC=F", "commodities", "Soft commodities", category="raw_materials", unit="USD/ton"),
    FeedInstrument("COTTON", "Cotton", "CT=F", "commodities", "Soft commodities", category="raw_materials", unit="US cents/lb"),
    FeedInstrument("ORANGE_JUICE", "Frozen Orange Juice", "OJ=F", "commodities", "Agricultural softs", category="raw_materials", unit="US cents/lb"),
    FeedInstrument("BTC", "Bitcoin", "BTC-USD", "crypto", "Global risk appetite"),
    FeedInstrument("ETH", "Ethereum", "ETH-USD", "crypto", "Crypto breadth"),
    FeedInstrument("USDT", "Tether", "USDT-USD", "crypto", "Dollar stablecoin liquidity"),
    FeedInstrument("BNB", "BNB", "BNB-USD", "crypto", "Exchange utility token"),
    FeedInstrument("XRP", "XRP", "XRP-USD", "crypto", "Cross-border payment"),
    FeedInstrument("USDC", "USD Coin", "USDC-USD", "crypto", "Dollar stablecoin liquidity"),
    FeedInstrument("SOL", "Solana", "SOL-USD", "crypto", "L1 network speed"),
    FeedInstrument("TRX", "TRON", "TRX-USD", "crypto", "High-throughput settlement"),
    FeedInstrument("DOGE", "Dogecoin", "DOGE-USD", "crypto", "Meme speculation pulse"),
    FeedInstrument("LINK", "Chainlink", "LINK-USD", "crypto", "Oracle infrastructure"),
    FeedInstrument("ADA", "Cardano", "ADA-USD", "crypto", "Proof-of-stake L1"),
    FeedInstrument("XLM", "Stellar", "XLM-USD", "crypto", "Cross-border settlement"),
    FeedInstrument("NEAR", "NEAR Protocol", "NEAR-USD", "crypto", "L1 developer activity"),
    FeedInstrument("BCH", "Bitcoin Cash", "BCH-USD", "crypto", "Bitcoin fork liquidity"),
    FeedInstrument("UNI", "Uniswap", "UNI7083-USD", "crypto", "DeFi activity"),
    FeedInstrument("HBAR", "Hedera", "HBAR-USD", "crypto", "Enterprise DLT adoption"),
    FeedInstrument("LTC", "Litecoin", "LTC-USD", "crypto", "Payments network"),
    FeedInstrument("AVAX", "Avalanche", "AVAX-USD", "crypto", "L1 subnet ecosystem"),
    FeedInstrument("SUI", "Sui", "SUI20947-USD", "crypto", "L1 growth beta"),
    FeedInstrument("TON", "Toncoin", "TON-USD", "crypto", "Messaging ecosystem"),
    FeedInstrument("CRO", "Cronos", "CRO-USD", "crypto", "Exchange ecosystem"),
    FeedInstrument("SHIB", "Shiba Inu", "SHIB-USD", "crypto", "Meme token breadth"),
    FeedInstrument("DOT", "Polkadot", "DOT-USD", "crypto", "Interoperability network"),
    FeedInstrument("PEPE", "Pepe", "PEPE24478-USD", "crypto", "Meme speculation pulse"),
    FeedInstrument("ICP", "Internet Computer", "ICP-USD", "crypto", "Decentralized compute"),
    FeedInstrument("ARB", "Arbitrum", "ARB-USD", "crypto", "Ethereum L2 activity"),
    FeedInstrument("FIL", "Filecoin", "FIL-USD", "crypto", "Decentralized storage"),
    FeedInstrument("APT", "Aptos", "APT21794-USD", "crypto", "L1 developer activity"),
    FeedInstrument("OP", "Optimism", "OP-USD", "crypto", "Ethereum L2 activity"),
    FeedInstrument("MKR", "Maker", "MKR-USD", "crypto", "DeFi credit protocol"),
    FeedInstrument("INJ", "Injective", "INJ-USD", "crypto", "On-chain markets"),
)

_VN_INDICES = frozenset(
    {"VNINDEX", "VN30", "HNXINDEX", "HNXINDEX30", "UPCOMINDEX", "HNX", "UPCOM", "VN-INDEX", "HNX-INDEX", "UPCOM-INDEX", "VN100"}
)


def find_instrument(symbol: str) -> FeedInstrument | None:
    """Resolve a catalog or fallthrough Vietnam stock symbol to a FeedInstrument."""
    normalized = symbol.strip().upper()
    hit = next(
        (
            instrument
            for instrument in GLOBAL_MARKET_INSTRUMENTS
            if instrument.symbol == normalized or instrument.yahoo_symbol.upper() == normalized
        ),
        None,
    )
    if hit is not None:
        return hit
    if _looks_like_vn_ticker(normalized):
        return FeedInstrument(
            symbol=normalized,
            name=normalized,
            yahoo_symbol="",
            group="vn_stocks",
            focus="Vietnam equity",
            data_source="vnstock",
            vn_symbol=normalized,
        )
    return None


def _looks_like_vn_ticker(symbol: str) -> bool:
    return bool(symbol) and 3 <= len(symbol) <= 5 and symbol.isalpha()


def _safe_float(value: Any) -> float | None:
    try:
        if value is None or value == "":
            return None
        return float(value)
    except (TypeError, ValueError):
        return None


def _is_vn_stock_equity(instrument: FeedInstrument) -> bool:
    """True only for individual VN listings (need x1000 to raw VND scaling)."""
    if instrument.data_source != "vnstock":
        return False
    return (instrument.symbol or "").upper() not in _VN_INDICES


def _timestamp_iso(value: Any) -> str:
    try:
        ts = pd.Timestamp(value)
        if ts.tzinfo is None:
            ts = ts.tz_localize(timezone.utc)
        else:
            ts = ts.tz_convert(timezone.utc)
        return ts.isoformat()
    except Exception:
        return _utc_now_iso()


def _utc_now_iso() -> str:
    return datetime.now(timezone.utc).replace(microsecond=0).isoformat()

