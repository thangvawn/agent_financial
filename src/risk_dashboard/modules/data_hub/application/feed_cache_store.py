from __future__ import annotations

import json
import threading
import time
from collections import OrderedDict
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from risk_dashboard.modules.data_hub.application.feed_timeframes import _history_cache_ttl_seconds
from risk_dashboard.modules.data_hub.application.quote_quality import timestamp

_PROJECT_ROOT = Path(__file__).resolve().parents[5]
GLOBAL_MARKET_CACHE_DIR = _PROJECT_ROOT / "data" / "global_market_prices"
_DEFAULT_SNAPSHOT_CACHE_AGE_SECONDS = 75
_MAX_MEM_HISTORY_ENTRIES = 512
_MEM_HISTORY_CACHE_LOCK = threading.Lock()
_MEM_HISTORY_CACHE: OrderedDict[str, tuple[float, dict[str, Any]]] = OrderedDict()


def _evict_history_cache_locked(mem_cache: dict[str, tuple[float, dict[str, Any]]]) -> None:
    while len(mem_cache) > _MAX_MEM_HISTORY_ENTRIES:
        if isinstance(mem_cache, OrderedDict):
            mem_cache.popitem(last=False)
        else:
            mem_cache.pop(next(iter(mem_cache)))


def _touch_history_cache_locked(
    mem_cache: dict[str, tuple[float, dict[str, Any]]], key: str
) -> None:
    if isinstance(mem_cache, OrderedDict) and key in mem_cache:
        mem_cache.move_to_end(key)


def load_snapshot_cache(cache_dir: Path) -> dict[str, Any]:
    path = cache_dir / "global_market_snapshot.json"
    if not path.exists():
        return {}
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except Exception:
        return {}


def write_snapshot_cache(cache_dir: Path, payload: dict[str, Any]) -> None:
    from risk_dashboard.modules.data_hub.application import global_market_feed as _facade

    path = cache_dir / "global_market_snapshot.json"
    _facade._atomic_write_json(path, payload)


def history_path(cache_dir: Path, symbol: str, period: str, interval: str) -> Path:
    # v3 invalidates older caches capped at 4,000 bars so period=max reaches listing date.
    return cache_dir / "history" / f"v3_{symbol}_{period}_{interval}.json"


def history_key(cache_dir: Path, symbol: str, period: str, interval: str) -> str:
    return str(history_path(cache_dir, symbol, period, interval).resolve())


def load_history_cache(cache_dir: Path, symbol: str, period: str, interval: str) -> dict[str, Any]:
    from risk_dashboard.modules.data_hub.application import global_market_feed as _facade

    mem_cache = _facade._MEM_HISTORY_CACHE
    key = history_key(cache_dir, symbol, period, interval)
    ttl = _history_cache_ttl_seconds(interval)
    now = time.time()
    with _MEM_HISTORY_CACHE_LOCK:
        entry = mem_cache.get(key)
        if entry is not None:
            ts, payload = entry
            if now - ts <= ttl and payload:
                _touch_history_cache_locked(mem_cache, key)
                return payload

    path = history_path(cache_dir, symbol, period, interval)
    if not path.exists():
        return {}
    try:
        payload = json.loads(path.read_text(encoding="utf-8"))
        with _MEM_HISTORY_CACHE_LOCK:
            mem_cache[key] = (now, payload)
            _touch_history_cache_locked(mem_cache, key)
            _evict_history_cache_locked(mem_cache)
        return payload
    except Exception:
        return {}


def write_history_cache(
    cache_dir: Path,
    symbol: str,
    period: str,
    interval: str,
    payload: dict[str, Any],
) -> None:
    from risk_dashboard.modules.data_hub.application import global_market_feed as _facade

    mem_cache = _facade._MEM_HISTORY_CACHE
    key = history_key(cache_dir, symbol, period, interval)
    with _MEM_HISTORY_CACHE_LOCK:
        mem_cache[key] = (time.time(), payload)
        _touch_history_cache_locked(mem_cache, key)
        _evict_history_cache_locked(mem_cache)
    path = history_path(cache_dir, symbol, period, interval)
    _facade._atomic_write_json(path, payload)


def is_history_fresh(payload: dict[str, Any] | None, ttl_seconds: int) -> bool:
    as_of = timestamp((payload or {}).get("as_of"))
    return bool(as_of and 0 <= (datetime.now(timezone.utc) - as_of).total_seconds() <= ttl_seconds)

