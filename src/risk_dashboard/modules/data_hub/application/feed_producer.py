from __future__ import annotations

import logging
import os
import threading
from pathlib import Path
from typing import Any

from risk_dashboard.modules.data_hub.application.feed_cache_store import (
    GLOBAL_MARKET_CACHE_DIR,
    _DEFAULT_SNAPSHOT_CACHE_AGE_SECONDS,
    history_key,
    history_path,
    is_history_fresh,
    load_history_cache,
    load_snapshot_cache,
    write_history_cache,
    write_snapshot_cache,
)
from risk_dashboard.modules.data_hub.application.feed_catalog import (
    GLOBAL_MARKET_INSTRUMENTS,
    FeedInstrument,
    _utc_now_iso,
)
from risk_dashboard.modules.data_hub.application.feed_history_coordinator import (
    build_history_response,
    coordinate_history_fetch,
)
from risk_dashboard.modules.data_hub.application.feed_history_fetchers import (
    fetch_vnstock_history,
    fetch_yahoo_history,
)
from risk_dashboard.modules.data_hub.application.feed_snapshot_extras import (
    fetch_crypto_snapshot_items,
    fetch_vnstock_snapshot_items,
)
from risk_dashboard.modules.data_hub.application.feed_snapshot_yahoo import fetch_yahoo_snapshot
from risk_dashboard.modules.data_hub.application.feed_yahoo_helpers import _merge_snapshot
from risk_dashboard.modules.data_hub.application.quote_quality import quote_health, quote_summary
from risk_dashboard.platform.security.commercial_guard import non_commercial_feed_disabled

logger = logging.getLogger(__name__)

_REFRESH_LOCK = threading.Lock()
_REFRESH_IN_FLIGHT: dict[str, bool] = {"global": False, "crypto": False}
_SNAPSHOT_CACHE_LOCK = threading.Lock()


class GlobalMarketFeedProducer:
    """Thread-safe cache and provider orchestrator for global and VN market quotes."""

    def __init__(
        self,
        *,
        cache_dir: Path = GLOBAL_MARKET_CACHE_DIR,
        max_cache_age_seconds: int | None = None,
    ) -> None:
        self.cache_dir = cache_dir
        configured_age = max_cache_age_seconds
        if configured_age is None:
            try:
                configured_age = int(
                    os.getenv("GLOBAL_MARKET_CACHE_TTL_SEC", str(_DEFAULT_SNAPSHOT_CACHE_AGE_SECONDS))
                )
            except (TypeError, ValueError):
                configured_age = _DEFAULT_SNAPSHOT_CACHE_AGE_SECONDS
            configured_age = max(configured_age, 30)
        else:
            configured_age = max(int(configured_age), 0)
        self.max_cache_age_seconds = configured_age

    def snapshot(self, *, force_refresh: bool = False, read_only: bool = False) -> dict[str, Any]:
        commercial_blocked = non_commercial_feed_disabled()
        cached = self._load_cache()
        if not read_only and not commercial_blocked and (force_refresh or not self._is_cache_fresh(cached)):
            live = self._fetch_yahoo_snapshot()
            if not live.get("items"):
                live = {"items": []}
            with _SNAPSHOT_CACHE_LOCK:
                latest_cached = self._load_cache()
                cached = _merge_snapshot(latest_cached, live)
                self._write_cache(cached)

        items = cached.get("items", []) if isinstance(cached, dict) else []
        by_group = {"indices": [], "fx": [], "commodities": [], "crypto": []}
        for item in items:
            group = item.get("group")
            if group in by_group:
                by_group[group].append(
                    quote_health(item, fallback_fetched_at=cached.get("as_of"), max_fetch_age=self.max_cache_age_seconds)
                )

        group_meta = {
            group: quote_summary(rows, expected=sum(i.group == group for i in GLOBAL_MARKET_INSTRUMENTS))
            for group, rows in by_group.items()
        }
        is_fresh = not commercial_blocked and self._is_cache_fresh(cached)
        return {
            "as_of": cached.get("as_of") if isinstance(cached, dict) else None,
            "source": cached.get("source", "yahoo_finance") if isinstance(cached, dict) else "yahoo_finance",
            "data_interval": cached.get("data_interval", "1d") if isinstance(cached, dict) else "1d",
            "freshness": "fresh" if is_fresh else "stale" if items else "degraded",
            "stale_reason": (
                None if is_fresh
                else "non_commercial_feed_disabled" if commercial_blocked
                else "live_feed_unavailable_using_cache" if items
                else "live_feed_unavailable_no_cache"
            ),
            "groups": by_group,
            "group_meta": group_meta,
        }

    def _launch_background_worker(self, task_key: str, thread_name: str, task: Any) -> bool:
        """Acquire per-group refresh lock and run one daemon refresh task."""
        with _REFRESH_LOCK:
            if _REFRESH_IN_FLIGHT.get(task_key):
                return False
            _REFRESH_IN_FLIGHT[task_key] = True

        def worker() -> None:
            try:
                task()
            except Exception:
                logger.exception("Background market refresh failed (%s)", thread_name)
            finally:
                with _REFRESH_LOCK:
                    _REFRESH_IN_FLIGHT[task_key] = False

        threading.Thread(target=worker, name=thread_name, daemon=True).start()
        return True

    def refresh_in_background(self) -> bool:
        """Start one provider refresh without blocking an HTTP request."""
        return self._launch_background_worker(
            "global", "global-market-refresh", lambda: self.snapshot(force_refresh=True)
        )

    def refresh_crypto_in_background(self) -> bool:
        """Refresh only the CoinGecko group without waiting on Yahoo data."""
        def _refresh_crypto() -> None:
            crypto_items = self._fetch_crypto_snapshot_items()
            if not crypto_items:
                return
            with _SNAPSHOT_CACHE_LOCK:
                cached = self._load_cache()
                merged = _merge_snapshot(
                    cached, {"as_of": _utc_now_iso(), "items": crypto_items}, refreshed_groups={"crypto"}
                )
                merged["as_of"] = cached.get("as_of")
                self._write_cache(merged)

        return self._launch_background_worker("crypto", "crypto-market-refresh", _refresh_crypto)

    def history(self, *, symbol: str, period: str = "6mo", interval: str = "1d", force_refresh: bool = False) -> dict[str, Any]:
        return coordinate_history_fetch(self, symbol=symbol, period=period, interval=interval, force_refresh=force_refresh)

    def _history_response(self, instrument, period, interval, cached, fresh, refresh_status):
        return build_history_response(instrument, period, interval, cached, fresh, refresh_status)

    def _fetch_yahoo_snapshot(self) -> dict[str, Any]:
        return fetch_yahoo_snapshot(self)

    def _fetch_crypto_snapshot_items(self) -> list[dict[str, Any]]:
        return fetch_crypto_snapshot_items()

    def _fetch_vnstock_snapshot_items(self) -> list[dict[str, Any]]:
        return fetch_vnstock_snapshot_items()

    def _fetch_yahoo_history(self, *, instrument: FeedInstrument, period: str, interval: str) -> dict[str, Any]:
        return fetch_yahoo_history(instrument=instrument, period=period, interval=interval)

    def _fetch_vnstock_history(self, *, instrument: FeedInstrument, period: str, interval: str) -> dict[str, Any]:
        return fetch_vnstock_history(instrument=instrument, period=period, interval=interval)

    def _load_cache(self) -> dict[str, Any]:
        return load_snapshot_cache(self.cache_dir)

    def _load_history_cache(self, symbol: str, period: str, interval: str) -> dict[str, Any]:
        return load_history_cache(self.cache_dir, symbol, period, interval)

    def _write_cache(self, payload: dict[str, Any]) -> None:
        write_snapshot_cache(self.cache_dir, payload)

    def _write_history_cache(self, symbol: str, period: str, interval: str, payload: dict[str, Any]) -> None:
        write_history_cache(self.cache_dir, symbol, period, interval, payload)

    def _history_path(self, symbol: str, period: str, interval: str) -> Path:
        return history_path(self.cache_dir, symbol, period, interval)

    def _history_key(self, symbol: str, period: str, interval: str) -> str:
        return history_key(self.cache_dir, symbol, period, interval)

    def _is_history_fresh(self, payload: dict[str, Any] | None, ttl_seconds: int) -> bool:
        return is_history_fresh(payload, ttl_seconds)

    def _is_cache_fresh(self, payload: dict[str, Any] | None) -> bool:
        return self._is_history_fresh(payload, self.max_cache_age_seconds)
