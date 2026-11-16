from __future__ import annotations

import contextlib
import json
import logging
import os
import sys
import tempfile
import threading
import time
from pathlib import Path
from typing import Any

logger = logging.getLogger(__name__)


def _atomic_write_json(path: Path, payload: dict[str, Any]) -> bool:
    """Atomically write JSON payload to disk, degrading cleanly on permission errors."""
    tmp_path = None
    try:
        path.parent.mkdir(parents=True, exist_ok=True)
        with tempfile.NamedTemporaryFile(
            mode="w",
            encoding="utf-8",
            dir=path.parent,
            prefix=path.name + ".tmp.",
            delete=False,
        ) as handle:
            tmp_path = Path(handle.name)
            json.dump(payload, handle, ensure_ascii=False)
        os.replace(tmp_path, path)
        return True
    except (PermissionError, OSError) as exc:
        logger.warning("Failed to write JSON cache to %s: %s", path, exc)
        return False
    finally:
        if tmp_path is not None:
            tmp_path.unlink(missing_ok=True)


class _VnstockRateExceeded(RuntimeError):
    """Raised when vnstock library tries to terminate the process on rate limit."""


_VNSTOCK_EXIT_LOCK = threading.RLock()


@contextlib.contextmanager
def _vnstock_safe():
    """Intercept vnstock's sys.exit()/os._exit() rate-limit kill so we degrade gracefully."""
    with _VNSTOCK_EXIT_LOCK:
        original_sys_exit = sys.exit
        original_os_exit = os._exit

        def _trap(code: Any = 0) -> None:
            raise _VnstockRateExceeded(f"vnstock attempted to terminate process (code={code})")

        sys.exit = _trap
        os._exit = _trap
        try:
            yield
        finally:
            sys.exit = original_sys_exit
            os._exit = original_os_exit


class _RateLimiter:
    """Sliding-window rate limiter. Blocks until under max_requests in window_seconds."""

    def __init__(self, max_requests: int, window_seconds: int) -> None:
        self.max_requests = max_requests
        self.window = window_seconds
        self._lock = threading.Lock()
        self._timestamps: list[float] = []

    def try_acquire(self) -> bool:
        with self._lock:
            now = time.time()
            cutoff = now - self.window
            while self._timestamps and self._timestamps[0] < cutoff:
                self._timestamps.pop(0)
            if len(self._timestamps) < self.max_requests:
                self._timestamps.append(now)
                return True
            return False

    def acquire(self) -> None:
        while True:
            with self._lock:
                now = time.time()
                cutoff = now - self.window
                while self._timestamps and self._timestamps[0] < cutoff:
                    self._timestamps.pop(0)
                if len(self._timestamps) < self.max_requests:
                    self._timestamps.append(now)
                    return
                wait_for = max(0.0, (self._timestamps[0] + self.window) - now)
            time.sleep(min(wait_for + 0.05, 2.0))


# Global rate limiter — vnstock guest tier allows 20 req/min, cap at 15/min for safety.
_VNSTOCK_RATE_LIMITER = _RateLimiter(max_requests=15, window_seconds=60)

