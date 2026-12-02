"""Explicit provider capability boundary. No credential tricks or fabricated fields.

Vnstock Market.trade_history schema:
https://www.vnstocks.com/docs/vnstock/thi-truong-market (sections 2.7/2.8).
Old chart caches do not meet this contract and are not silently promoted.
"""

from __future__ import annotations

from datetime import datetime, timedelta, timezone
from statistics import mean

from risk_dashboard.modules.data_hub.domain.screener.indicators import number

ICT = timezone(timedelta(hours=7))
REFERENCE = "https://www.vnstocks.com/docs/vnstock/thi-truong-market"


class ProviderUnavailable(RuntimeError):
    pass


def from_trade_history(symbol, records, *, source, now=None):
    """Provider's raw/adjusted VND prices and actual matched turnover, not C×V."""
    now = now or datetime.now(ICT)
    cutoff = (
        now.date().isoformat() if now.hour >= 16 else (now.date() - timedelta(days=1)).isoformat()
    )
    bars = []
    factors = []
    for r in records:
        day = str(r.get("trading_date", ""))[:10]
        if not day or day > cutoff:
            continue
        bar = {
            "date": day,
            "is_final": True,
            "volume": number(r.get("matched_volume")),
            "matched_turnover_vnd": number(r.get("matched_value")),
        }
        for k in ("open", "high", "low", "close"):
            bar[k] = number(r.get(k + "_adjusted"))
        bars.append(bar)
        raw, adjusted = number(r.get("close")), bar["close"]
        factors.append((day, adjusted / raw if adjusted and raw and raw > 0 else None))
    bars.sort(key=lambda b: b["date"])
    factors.sort()
    recent = [factor for _, factor in factors[-25:]]
    # Without an explicit share adjustment factor, conservatively withhold
    # volume-based signals across ANY adjustment-factor change in the 25-day window.
    comparable = (
        len(recent) == 25
        and all(x is not None and x > 0 for x in recent)
        and max(recent) - min(recent) <= mean(recent) * 0.001
    )
    return {
        "source": source,
        "price_unit": "VND",
        "price_basis": "corporate_action_adjusted",
        "adjustment_reference": REFERENCE,
        "return_basis": "corporate_action_adjusted",
        "volume_basis": "as_traded_no_splits" if comparable else "unverified",
        "volume_comparison_window": 25,
        "fetched_at": now.isoformat(),
        "bars": bars,
    }


class VnstockScreenerProvider:
    def __init__(self):
        try:
            from vnstock import Market
        except ImportError as exc:
            raise ProviderUnavailable(
                "provider_capability_missing: "
                "vnstock Market.trade_history chưa có trong bản cài đặt."
            ) from exc
        self.market = Market("ssi")
        self._index_frames = {}

    def _index(self, symbol):
        if symbol not in self._index_frames:
            try:
                frame = self.market.index(symbol).ohlcv(length="400b")
            except Exception as exc:
                if type(exc).__name__ == "CredentialError":
                    raise ProviderUnavailable("SSI FastConnect cần SSI_API_KEY và SSI_API_SECRET có quyền dữ liệu.") from exc
                raise
            if frame is None or frame.empty or "time" not in frame:
                raise ProviderUnavailable("SSI chưa cung cấp lịch sử chỉ số.")
            self._index_frames[symbol] = frame
        return self._index_frames[symbol]

    def calendar(self):
        # Use observed VNINDEX sessions only up to the last date actually returned.
        # Do not infer exchange holidays or future sessions from weekdays.
        today = datetime.now(ICT).date().isoformat()
        sessions = sorted({str(t)[:10] for t in self._index("VNINDEX")["time"]
                           if str(t)[:10] <= today})
        if not sessions:
            raise ProviderUnavailable("SSI chưa cung cấp phiên VNINDEX.")
        return {"source": "vnstock:ssi:VNINDEX:observed", "sessions": sessions,
                "valid_through": sessions[-1]}

    def benchmark(self, symbol):
        frame = self._index(symbol)
        now = datetime.now(ICT)
        cutoff = (
            now.date().isoformat()
            if now.hour >= 16
            else (now.date() - timedelta(days=1)).isoformat()
        )
        bars = []
        for r in frame.to_dict("records"):
            day = str(r.get("time", ""))[:10]
            if day and day <= cutoff:
                bars.append(
                    {
                        **{k: number(r.get(k)) for k in ("open", "high", "low", "close", "volume")},
                        "date": day,
                        "is_final": True,
                    }
                )
        return {
            "history": {
                "source": "vnstock:ssi:index",
                "bars": bars,
                "price_unit": "index_points",
                "price_basis": "index_price",
                "volume_basis": "index",
                "adjustment_reference": REFERENCE,
                "return_basis": "price",
            }
        }

    def equity(self, symbol):
        handle = self.market.equity(symbol)
        trades = handle.trade_history(limit=400)
        adjusted = handle.ohlcv(length="400b")
        if trades is None or trades.empty or adjusted is None or adjusted.empty:
            raise ProviderUnavailable("SSI chưa cung cấp đủ giá điều chỉnh và giá trị khớp lệnh.")
        records = join_ssi_sessions(symbol, trades.to_dict("records"), adjusted.to_dict("records"))
        return {
            "security_type": "common_stock",
            "history": from_trade_history(symbol, records, source="vnstock:ssi:ohlcv+trade_history"),
        }


def join_ssi_sessions(symbol, raw_rows, adjusted_rows):
    """SSI trade stats use VND, while Vnstock's adjusted equity OHLC uses 1,000 VND."""
    prices = {}
    for row in adjusted_rows:
        day = str(row["time"])[:10]
        if day in prices:
            raise ProviderUnavailable("SSI trả nến trùng phiên.")
        prices[day] = row
    joined = []
    seen = set()
    for row in raw_rows:
        day = str(row["trading_date"])[:10]
        if day in seen or (row.get("symbol") and row["symbol"] != symbol):
            raise ProviderUnavailable("SSI trả dữ liệu trùng phiên hoặc sai mã.")
        seen.add(day)
        entry = dict(row)
        for key in ("open", "high", "low", "close"):
            price = number(prices.get(day, {}).get(key))
            entry[key + "_adjusted"] = None if price is None else price * 1000
        joined.append(entry)
    return joined
