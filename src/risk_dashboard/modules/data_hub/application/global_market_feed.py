from __future__ import annotations

"""Public facade preserving the stable global_market_feed import & patch surface."""

from risk_dashboard.data.yahoo_client import download_yahoo
from risk_dashboard.modules.data_hub.application.feed_cache_store import (
    GLOBAL_MARKET_CACHE_DIR,
    _DEFAULT_SNAPSHOT_CACHE_AGE_SECONDS,
    _MEM_HISTORY_CACHE,
)
from risk_dashboard.modules.data_hub.application.feed_catalog import (
    GLOBAL_MARKET_INSTRUMENTS,
    _VN_INDICES,
    FeedInstrument,
    _is_vn_stock_equity,
    _looks_like_vn_ticker,
    _safe_float,
    _timestamp_iso,
    _utc_now_iso,
    find_instrument,
)
from risk_dashboard.modules.data_hub.application.feed_producer import GlobalMarketFeedProducer
from risk_dashboard.modules.data_hub.application.feed_rate_limit import (
    _VNSTOCK_RATE_LIMITER,
    _RateLimiter,
    _VnstockRateExceeded,
    _atomic_write_json,
    _vnstock_safe,
)
from risk_dashboard.modules.data_hub.application.feed_timeframes import (
    _PANDAS_LEGACY_FREQ,
    _PERIOD_TO_DAYS,
    _SUPPORTED_HISTORY_INTERVALS,
    _VALID_HISTORY_PERIODS,
    _VNSTOCK_INTERVAL_MAP,
    _download_interval_for_history,
    _history_cache_ttl_seconds,
    _history_point_limit,
    _normalize_history_period,
    _normalize_requested_period,
    _period_to_days,
    _resample_compat,
    _resample_history_frame,
    _resample_vnstock_frame,
    _series_updated_at,
    _vnstock_interval,
)
from risk_dashboard.modules.data_hub.application.feed_vnstock_client import (
    _fetch_entrade_ohlcv,
    _fetch_vci_dataframe,
    _fetch_vnstock_dataframe,
)
from risk_dashboard.modules.data_hub.application.feed_yahoo_helpers import (
    _exchange_timezone,
    _extract_close_series,
    _extract_field_series,
    _extract_ohlcv_frame,
    _merge_snapshot,
    _previous_close,
    _same_exchange_day,
)

__all__ = [
    "FeedInstrument",
    "GLOBAL_MARKET_CACHE_DIR",
    "GLOBAL_MARKET_INSTRUMENTS",
    "GlobalMarketFeedProducer",
    "_DEFAULT_SNAPSHOT_CACHE_AGE_SECONDS",
    "_MEM_HISTORY_CACHE",
    "_PANDAS_LEGACY_FREQ",
    "_PERIOD_TO_DAYS",
    "_RateLimiter",
    "_SUPPORTED_HISTORY_INTERVALS",
    "_VALID_HISTORY_PERIODS",
    "_VNSTOCK_INTERVAL_MAP",
    "_VNSTOCK_RATE_LIMITER",
    "_VN_INDICES",
    "_VnstockRateExceeded",
    "_atomic_write_json",
    "_download_interval_for_history",
    "_exchange_timezone",
    "_extract_close_series",
    "_extract_field_series",
    "_extract_ohlcv_frame",
    "_fetch_entrade_ohlcv",
    "_fetch_vci_dataframe",
    "_fetch_vnstock_dataframe",
    "_history_cache_ttl_seconds",
    "_history_point_limit",
    "_is_vn_stock_equity",
    "_looks_like_vn_ticker",
    "_merge_snapshot",
    "_normalize_history_period",
    "_normalize_requested_period",
    "_period_to_days",
    "_previous_close",
    "_resample_compat",
    "_resample_history_frame",
    "_resample_vnstock_frame",
    "_safe_float",
    "_same_exchange_day",
    "_series_updated_at",
    "_timestamp_iso",
    "_utc_now_iso",
    "_vnstock_interval",
    "_vnstock_safe",
    "download_yahoo",
    "find_instrument",
]
