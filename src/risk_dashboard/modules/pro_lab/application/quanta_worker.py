"""Process daily bars independently of browser sessions."""

import logging
import os
import threading

from risk_dashboard.platform.database import open_db

from . import quanta_market as market
from .quanta_paper import advance, observe_open

log = logging.getLogger(__name__)
_stop = threading.Event()
_thread = None


def tick():
    with open_db() as conn:
        rows = conn.execute("""SELECT p.id,p.revision,v.ticker FROM quanta_paper p
          JOIN quanta_backtests b ON b.id=p.backtest_id JOIN quanta_versions v ON v.id=b.version_id
          WHERE p.status IN ('running','paused','closing') ORDER BY v.ticker""").fetchall()
    at = market.now()
    feeds = {}
    for row in rows:
        try:
            ticker = row["ticker"]
            if ticker not in feeds:
                feeds[ticker] = market.observation(ticker, at)
            _, closed, opening = feeds[ticker]
            advance(row["id"], closed, at)
            observe_open(row["id"], opening, at, closed[-1]["time"])
        except Exception as exc:
            log.warning("Paper session %s waiting for data: %s", row["id"], exc)
            with open_db() as conn:
                conn.execute(
                    "UPDATE quanta_paper SET issue=? WHERE id=? AND revision=?",
                    (str(exc)[:240], row["id"], row["revision"]),
                )


def _loop():
    while not _stop.is_set():
        try:
            tick()
        except Exception:
            log.exception("Quanta daily scheduler")
        _stop.wait(60)


def start():
    global _thread
    if os.getenv("ENABLE_QUANTA_PAPER_WORKER", "1").lower() in {"0", "off", "false"} or (
        _thread and _thread.is_alive()
    ):
        return
    _stop.clear()
    _thread = threading.Thread(target=_loop, name="quanta-daily", daemon=True)
    _thread.start()


def stop():
    _stop.set()
    if _thread:
        _thread.join(timeout=3)
