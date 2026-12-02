from __future__ import annotations

import logging
import threading
import time
from concurrent.futures import Future
from typing import Any

from risk_dashboard.modules.data_hub.application.feed_catalog import (
    FeedInstrument,
    _utc_now_iso,
    find_instrument,
)
from risk_dashboard.modules.data_hub.application.feed_timeframes import (
    _SUPPORTED_HISTORY_INTERVALS,
    _history_cache_ttl_seconds,
    _normalize_history_period,
    _normalize_requested_period,
    dedupe_daily_points,
)
from risk_dashboard.platform.security.commercial_guard import non_commercial_feed_disabled

logger = logging.getLogger(__name__)

_HISTORY_GUARD = threading.Lock()
_HISTORY_IN_FLIGHT: dict[str, Future] = {}
_HISTORY_FORCED_AT: dict[str, float] = {}
_FORCE_REFRESH_MIN_SECONDS = 5


def build_history_response(
    instrument: FeedInstrument,
    period: str,
    interval: str,
    cached: dict[str, Any] | Any,
    fresh: bool,
    refresh_status: str,
) -> dict[str, Any]:
    """Assemble standardized history API response payload."""
    raw_points = cached.get("points", []) if isinstance(cached, dict) else []
    points = dedupe_daily_points(raw_points, interval)
    return {
        "symbol": instrument.symbol,
        "name": instrument.name,
        "yahoo_symbol": instrument.yahoo_symbol,
        "group": instrument.group,
        "focus": instrument.focus,
        "period": period,
        "interval": interval,
        "points": points,
        "source": instrument.data_source if instrument.data_source != "yahoo" else "yahoo_finance",
        "as_of": cached.get("as_of") if isinstance(cached, dict) else _utc_now_iso(),
        "freshness": "fresh" if fresh else "stale" if points else "degraded",
        "stale_reason": (
            None if fresh
            else "history_live_feed_unavailable_using_cache" if points
            else "history_live_feed_unavailable_no_cache"
        ),
        "refresh_status": refresh_status,
        "retry_after_seconds": _FORCE_REFRESH_MIN_SECONDS if refresh_status == "throttled" else 0,
    }


_HISTORY_WAIT_TIMEOUT_SECONDS = 30.0


def _run_history_fetch(
    producer: Any,
    instrument: FeedInstrument,
    period: str,
    cache_period: str,
    interval: str,
    ttl: int,
    force_refresh: bool,
    key: str,
    pending: Future,
    cached: dict[str, Any] | None = None,
    fresh: bool | None = None,
) -> dict[str, Any]:
    try:
        if cached is None:
            cached = producer._load_history_cache(instrument.symbol, cache_period, interval)
        if fresh is None:
            fresh = producer._is_history_fresh(cached, ttl)
        if fresh and not force_refresh:
            result = build_history_response(instrument, period, interval, cached, True, "cached")
        else:
            try:
                fetch = (
                    producer._fetch_vnstock_history
                    if instrument.data_source == "vnstock"
                    else producer._fetch_yahoo_history
                )
                live = fetch(instrument=instrument, period=period, interval=interval)
            except Exception:
                logger.exception("History provider failed for %s", instrument.symbol)
                live = {}
            success = bool(live.get("points"))
            if success:
                producer._write_history_cache(instrument.symbol, cache_period, interval, live)
                cached = live
            result = build_history_response(
                instrument, period, interval, cached, success, "updated" if success else "failed"
            )
        pending.set_result(result)
        return result
    except BaseException as exc:
        pending.set_exception(exc)
        raise
    finally:
        with _HISTORY_GUARD:
            _HISTORY_IN_FLIGHT.pop(key, None)


def coordinate_history_fetch(
    producer: Any,
    *,
    symbol: str,
    period: str = "6mo",
    interval: str = "1d",
    force_refresh: bool = False,
) -> dict[str, Any]:
    """Deduplicate concurrent history fetches and respect cache + force-refresh throttling."""
    instrument = find_instrument(symbol)
    if instrument is None:
        return {
            "symbol": symbol.upper(),
            "name": symbol.upper(),
            "points": [],
            "freshness": "degraded",
            "stale_reason": "unknown_symbol",
            "source": "yahoo_finance",
            "as_of": _utc_now_iso(),
        }

    interval = interval if interval in _SUPPORTED_HISTORY_INTERVALS else "1d"
    period = _normalize_requested_period(period)
    cache_period = period if instrument.data_source == "vnstock" else _normalize_history_period(period, interval)
    ttl = _history_cache_ttl_seconds(interval)
    cached = producer._load_history_cache(instrument.symbol, cache_period, interval)
    fresh = producer._is_history_fresh(cached, ttl)
    if (fresh and not force_refresh) or non_commercial_feed_disabled():
        return build_history_response(
            instrument,
            period,
            interval,
            cached,
            fresh and not non_commercial_feed_disabled(),
            "disabled_commercial_mode" if non_commercial_feed_disabled() else "cached",
        )

    key = producer._history_key(instrument.symbol, cache_period, interval)
    with _HISTORY_GUARD:
        pending = _HISTORY_IN_FLIGHT.get(key)
        if pending is None:
            elapsed = time.monotonic() - _HISTORY_FORCED_AT.get(key, -float("inf"))
            if force_refresh and elapsed < _FORCE_REFRESH_MIN_SECONDS:
                return build_history_response(instrument, period, interval, cached, fresh, "throttled")
            pending = Future()
            _HISTORY_IN_FLIGHT[key] = pending
            owner = True
            if force_refresh:
                _HISTORY_FORCED_AT[key] = time.monotonic()
                if len(_HISTORY_FORCED_AT) > 4096:
                    _HISTORY_FORCED_AT.pop(next(iter(_HISTORY_FORCED_AT)))
        else:
            owner = False
    if not owner:
        try:
            return pending.result(timeout=_HISTORY_WAIT_TIMEOUT_SECONDS)
        except TimeoutError:
            return build_history_response(instrument, period, interval, cached, False, "timeout")
    return _run_history_fetch(
        producer,
        instrument,
        period,
        cache_period,
        interval,
        ttl,
        force_refresh,
        key,
        pending,
        cached=cached,
        fresh=fresh,
    )

