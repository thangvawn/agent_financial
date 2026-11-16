from __future__ import annotations

import atexit
import json
import queue
import threading
from dataclasses import dataclass
from datetime import datetime, timezone
from pathlib import Path

from risk_dashboard.modules.analytics_monitoring.domain.events import AnalyticsEvent
from risk_dashboard.modules.analytics_monitoring.infrastructure.repositories.sqlite import (
    SqliteAnalyticsMonitoringRepository,
    new_analytics_event_id,
)
from risk_dashboard.platform.database.config import get_db_path

_MAX_QUEUE_SIZE = 2048
_BATCH_SIZE = 32
_FLUSH_INTERVAL_S = 0.5


@dataclass(frozen=True)
class _QueuedEvent:
    db_path: Path
    event: AnalyticsEvent


@dataclass(frozen=True)
class _FlushSignal:
    done: threading.Event


_STOP_SIGNAL = object()
_event_queue: queue.Queue[object] = queue.Queue(maxsize=_MAX_QUEUE_SIZE)
_worker_lock = threading.Lock()
_worker_thread: threading.Thread | None = None
_atexit_registered = False


def utc_now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def _persist_batch(items: list[_QueuedEvent]) -> None:
    if not items:
        return
    current_db = get_db_path()
    # Skip events bound to a superseded test DB path so delayed flushes cannot cross tests.
    eligible = [item.event for item in items if item.db_path == current_db]
    if not eligible:
        return
    try:
        SqliteAnalyticsMonitoringRepository().save_events(eligible)
    except Exception:
        return


def _worker_loop() -> None:
    global _worker_thread
    try:
        while True:
            try:
                first = _event_queue.get(timeout=_FLUSH_INTERVAL_S)
            except queue.Empty:
                continue
            batch: list[_QueuedEvent] = []
            flushes: list[threading.Event] = []
            stop_requested = False

            def _accept(item: object) -> None:
                nonlocal stop_requested
                if item is _STOP_SIGNAL:
                    stop_requested = True
                elif isinstance(item, _FlushSignal):
                    flushes.append(item.done)
                elif isinstance(item, _QueuedEvent):
                    batch.append(item)

            _accept(first)
            while len(batch) < _BATCH_SIZE or stop_requested:
                try:
                    _accept(_event_queue.get_nowait())
                except queue.Empty:
                    break
            _persist_batch(batch)
            for done in flushes:
                done.set()
            if stop_requested:
                break
    finally:
        with _worker_lock:
            _worker_thread = None


def _ensure_worker_started() -> None:
    global _worker_thread, _atexit_registered
    with _worker_lock:
        if _worker_thread is None or not _worker_thread.is_alive():
            _worker_thread = threading.Thread(
                target=_worker_loop, name="analytics-ops-emitter", daemon=True
            )
            _worker_thread.start()
        if not _atexit_registered:
            atexit.register(shutdown_analytics_emitter)
            _atexit_registered = True


def flush_analytics_events(timeout: float = 2.0) -> bool:
    """Flush queued analytics events to SQLite; returns True if drained in time."""
    with _worker_lock:
        worker = _worker_thread
    if worker is None or not worker.is_alive():
        return True
    done = threading.Event()
    try:
        _event_queue.put(_FlushSignal(done=done), timeout=timeout)
    except queue.Full:
        return False
    return done.wait(timeout=timeout)


def shutdown_analytics_emitter(timeout: float = 1.0) -> None:
    """Flush remaining queued events and stop the background emitter thread."""
    with _worker_lock:
        worker = _worker_thread
    if worker is None or not worker.is_alive():
        return
    try:
        _event_queue.put(_STOP_SIGNAL, timeout=timeout)
    except queue.Full:
        return
    worker.join(timeout=timeout)


def emit_analytics_event(
    *, event_name: str, event_category: str, module: str, surface: str,
    properties: dict[str, object] | None = None, user_id: str | None = None,
    session_id: str | None = None, persona_segment: str | None = None,
    route: str | None = None, locale: str | None = None, device_type: str | None = None,
    source_surface: str | None = None, target_surface: str | None = None,
    timestamp: str | None = None, defer: bool = False,
) -> None:
    try:
        event = AnalyticsEvent(
            event_id=new_analytics_event_id(), event_name=event_name,
            event_category=event_category, schema_version=1,
            timestamp=timestamp or utc_now_iso(), module=module, surface=surface,
            user_id=user_id, session_id=session_id, persona_segment=persona_segment,
            route=route, locale=locale, device_type=device_type,
            source_surface=source_surface, target_surface=target_surface,
            properties_json=json.dumps(properties or {}, ensure_ascii=False),
        )
        if defer:
            _ensure_worker_started()
            _event_queue.put_nowait(_QueuedEvent(db_path=get_db_path(), event=event))
            return
        SqliteAnalyticsMonitoringRepository().save_events([event])
    except Exception:
        return


def enqueue_ops_event(
    *, event_name: str, module: str, surface: str,
    properties: dict[str, object] | None = None,
    source_surface: str | None = None, target_surface: str | None = None,
) -> None:
    """Queue an ops event asynchronously without blocking the request path."""
    emit_analytics_event(
        event_name=event_name, event_category="ops", module=module, surface=surface,
        properties=properties, source_surface=source_surface, target_surface=target_surface,
        defer=True,
    )


def emit_product_event(
    *, event_name: str, module: str, surface: str,
    properties: dict[str, object] | None = None, user_id: str | None = None,
    session_id: str | None = None, persona_segment: str | None = None,
    route: str | None = None, source_surface: str | None = None,
    target_surface: str | None = None,
) -> None:
    emit_analytics_event(
        event_name=event_name, event_category="product", module=module, surface=surface,
        properties=properties, user_id=user_id, session_id=session_id,
        persona_segment=persona_segment, route=route,
        source_surface=source_surface, target_surface=target_surface,
    )


def emit_ops_event(
    *, event_name: str, module: str, surface: str,
    properties: dict[str, object] | None = None,
    source_surface: str | None = None, target_surface: str | None = None,
) -> None:
    emit_analytics_event(
        event_name=event_name, event_category="ops", module=module, surface=surface,
        properties=properties, source_surface=source_surface, target_surface=target_surface,
    )
