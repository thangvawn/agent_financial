"""Daily, completed Vietnamese equity candles and the shared Quanta runner."""

from __future__ import annotations

import json
import math
import subprocess
import sysconfig
from datetime import date, datetime, time, timedelta, timezone
from pathlib import Path
from zoneinfo import ZoneInfo

from risk_dashboard.modules.data_hub.application.feed_catalog import find_instrument
from risk_dashboard.modules.data_hub.application.services import DataHubService
from risk_dashboard.modules.market_summary.domain.trading_calendar import (
    VietnamExchangeTradingCalendar,
)
from risk_dashboard.platform.database.config import project_root

calendar = VietnamExchangeTradingCalendar()
VN = ZoneInfo("Asia/Ho_Chi_Minh")
CLOSE = time(15, 0)
ENGINE = project_root() / "frontend/src/features/simulation-lab/utils/quantaRunner.mjs"


def now() -> datetime:
    return datetime.now(timezone.utc)


def cutoff(at: datetime) -> str:
    local = at.astimezone(VN)
    day = local.date() if local.time() >= CLOSE else local.date() - timedelta(days=1)
    return day.isoformat()


def observation(ticker: str, at: datetime) -> tuple[str, list[dict], dict | None]:
    instrument = find_instrument(ticker)
    if not instrument or instrument.data_source != "vnstock":
        raise ValueError("V1 sử dụng cổ phiếu Việt Nam có dữ liệu nến ngày.")
    data = DataHubService().get_instrument_history(symbol=ticker, period="max", interval="1d")
    source = data.get("source") or ""
    if source.lower() in {"", "synthetic", "offline", "demo", "unknown"}:
        raise ValueError("Chưa có nguồn giá thật cho mã này.")
    opening_day = None
    opening = None
    last_closed = cutoff(at)
    if data.get("as_of"):
        stamp = datetime.fromisoformat(data["as_of"].replace("Z", "+00:00"))
        observed = min(at, stamp).astimezone(VN)
        last_closed = min(last_closed, cutoff(stamp))
        if observed.time() >= time(9, 0) and observed.date().isoformat() > last_closed:
            opening_day = observed.date().isoformat()
    else:
        last_closed = min(last_closed, (at.astimezone(VN).date() - timedelta(days=1)).isoformat())
    by_day = {}
    for point in data.get("points", []):
        stamp = str(point.get("date", ""))[:10]
        if stamp == opening_day and date.fromisoformat(stamp).weekday() < 5:
            price = point.get("open")
            if isinstance(price, (float, int)) and math.isfinite(price) and price > 0:
                opening = {"time": stamp, "open": price, "volume": point.get("volume")}
        if not stamp or stamp > last_closed or date.fromisoformat(stamp).weekday() >= 5:
            continue
        prices = [point.get(key) for key in ("open", "high", "low", "close")]
        if not all(isinstance(v, (int, float)) and math.isfinite(v) and v > 0 for v in prices):
            continue
        op, hi, lo, cl = prices
        if hi < max(op, cl) or lo > min(op, cl):
            continue
        if stamp in by_day:
            raise ValueError("Dữ liệu trùng ngày giao dịch.")
        by_day[stamp] = dict(
            time=stamp, open=op, high=hi, low=lo, close=cl, volume=point.get("volume") or 0
        )
    if len(by_day) < 2:
        raise ValueError("Chưa đủ nến ngày đã chốt.")
    return source, [by_day[day] for day in sorted(by_day)], opening


def history(ticker: str, at: datetime) -> tuple[str, list[dict]]:
    source, bars, _ = observation(ticker, at)
    return source, bars


def calculate(task: dict) -> dict:
    runner = (
        ENGINE
        if ENGINE.is_file()
        else Path(sysconfig.get_path("data")) / "share/northstar/quanta/quantaRunner.mjs"
    )
    try:
        result = subprocess.run(
            ["node", "--max-old-space-size=256", str(runner)],
            input=json.dumps(task),
            capture_output=True,
            text=True,
            timeout=18,
            check=False,
        )
    except (FileNotFoundError, subprocess.TimeoutExpired) as exc:
        raise RuntimeError("Bộ chạy Quanta chưa sẵn sàng hoặc phép tính quá thời hạn.") from exc
    if result.returncode:
        if result.returncode < 0:
            raise RuntimeError("Bộ chạy Quanta vượt giới hạn tài nguyên.")
        raise ValueError(result.stderr[:600] or "Không thể chạy mã Quanta.")
    return json.loads(result.stdout)
