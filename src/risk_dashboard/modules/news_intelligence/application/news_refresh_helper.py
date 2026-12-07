from __future__ import annotations

import logging
import threading
from typing import Callable

logger = logging.getLogger(__name__)

_NEWS_REFRESH_LOCK = threading.Lock()
_NEWS_REFRESH_IN_FLIGHT = False


def launch_background_news_refresh(task: Callable[[], None]) -> bool:
    """Launch at most one daemon thread to refresh persisted news feeds."""
    global _NEWS_REFRESH_IN_FLIGHT
    with _NEWS_REFRESH_LOCK:
        if _NEWS_REFRESH_IN_FLIGHT:
            return False
        _NEWS_REFRESH_IN_FLIGHT = True

    def _worker() -> None:
        global _NEWS_REFRESH_IN_FLIGHT
        try:
            task()
        except Exception:
            logger.exception("Background news refresh failed")
        finally:
            with _NEWS_REFRESH_LOCK:
                _NEWS_REFRESH_IN_FLIGHT = False

    threading.Thread(target=_worker, name="news-feed-refresh", daemon=True).start()
    return True
