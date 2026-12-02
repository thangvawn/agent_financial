"""Persistent per-strategy paper accounts. Each revision commits a complete candle batch."""

from __future__ import annotations

import json
from uuid import uuid4

from risk_dashboard.platform.database import open_db

from . import quanta_market as market
from .quanta_versions import encode, owned


def _view(row, detailed=False):
    account = json.loads(row["account"])
    curve = json.loads(row["curve"])
    last_closed = curve[-1]["time"]
    if account.get("lastOpen") and account["lastOpen"]["time"] > last_closed:
        curve.append(account["lastOpen"])
    last = curve[-1]
    position = account["position"]
    unrealized = position["shares"] * last["price"] - position["cost"] if position else 0
    return {
        **{
            k: row[k]
            for k in (
                "id",
                "backtest_id",
                "version_id",
                "name",
                "version",
                "ticker",
                "capital",
                "status",
                "cursor",
                "updated_at",
                "created_at",
                "revision",
                "issue",
                "slippage_bps",
            )
        },
        "last_closed": last_closed,
        "mark_price": last["price"],
        "mark_time": last["time"],
        "cash": account["cash"],
        "position": position,
        "pending": account["pending"],
        "realized": account["realized"],
        "unrealized": unrealized,
        "equity": last["equity"],
        "return_pct": (last["equity"] / row["capital"] - 1) * 100,
        "drawdown": max(account["drawdown"], 100 * (1 - last["equity"] / account["peakEquity"])),
        **({"events": json.loads(row["events"]), "curve": curve} if detailed else {}),
    }


_JOIN = """
    FROM quanta_paper p JOIN quanta_backtests b ON b.id=p.backtest_id
    JOIN quanta_versions v ON v.id=b.version_id"""
_FIELDS = """SELECT p.id,p.owner,p.backtest_id,p.capital,p.status,p.cursor,p.updated_at,
    p.created_at,p.revision,p.issue,p.account,b.version_id,v.version,v.ticker,v.name,
    json_extract(b.manifest,'$.assumptions.slippageBps') AS slippage_bps"""


def sessions(owner):
    with open_db() as conn:
        return [
            _view(r)
            for r in conn.execute(
                _FIELDS
                + ",json_array(json_extract(p.curve,'$[#-1]')) AS curve "
                + _JOIN
                + " WHERE p.owner=? ORDER BY p.created_at DESC",
                (owner,),
            )
        ]


def session(owner, sid):
    with open_db() as conn:
        row = conn.execute(
            _FIELDS + ",p.curve,p.events " + _JOIN + " WHERE p.owner=? AND p.id=?", (owner, sid)
        ).fetchone()
        if row is None:
            raise LookupError("Không tìm thấy phiên chạy.")
        return _view(row, detailed=True)


def activate(owner, req):
    key, test_id = str(req.request_id), str(req.backtest_id)

    def previous(conn):
        row = conn.execute(
            "SELECT * FROM quanta_paper WHERE owner=? AND request_id=?", (owner, key)
        ).fetchone()
        if row and (row["backtest_id"] != test_id or row["capital"] != req.capital):
            raise ValueError("Yêu cầu đã dùng cho phiên khác.")
        return row["id"] if row else None

    with open_db() as conn:
        existing = previous(conn)
        test = owned(conn, "quanta_backtests", owner, test_id)
        version = owned(conn, "quanta_versions", owner, test["version_id"])
    if existing:
        return session(owner, existing)
    at = market.now()
    _, seed = market.history(version["ticker"], at)
    cut = market.cutoff(at)
    state = dict(
        cash=req.capital,
        position=None,
        pending=None,
        session=0,
        previousDay="",
        realized=0,
        peakEquity=req.capital,
        drawdown=0,
    )
    curve = [dict(time=seed[-1]["time"], price=seed[-1]["close"], equity=req.capital)]
    with open_db() as conn:
        conn.execute("BEGIN IMMEDIATE")
        sid = previous(conn)
        if not sid:
            sid = str(uuid4())
            conn.execute(
                """INSERT INTO quanta_paper
                (id,owner,backtest_id,request_id,capital,status,created_at,signal_after,cursor,updated_at,account,bars,events,curve)
                VALUES (?,?,?,?,?,'running',?,?,?,?,?,?,'[]',?)""",
                (
                    sid,
                    owner,
                    test_id,
                    key,
                    req.capital,
                    at.isoformat(),
                    cut,
                    cut,
                    at.isoformat(),
                    encode(state),
                    encode(seed),
                    encode(curve),
                ),
            )
    return session(owner, sid)


def advance(sid, feed, at):
    with open_db() as conn:
        row = conn.execute(
            """SELECT p.*,v.code,b.manifest FROM quanta_paper p
            JOIN quanta_backtests b ON b.id=p.backtest_id
            JOIN quanta_versions v ON v.id=b.version_id
            WHERE p.id=? AND p.status IN ('running','paused','closing')""",
            (sid,),
        ).fetchone()
    if row is None:
        return
    newer = [b for b in feed if b["time"] > row["cursor"]]
    if not newer:
        expected = market.cutoff(at)
        note = None
        if (
            market.calendar.is_trading_day(market.date.fromisoformat(expected))
            and feed[-1]["time"] < expected
        ):
            note = "Chờ nguồn cập nhật nến ngày; nến gần nhất " + feed[-1]["time"]
        if row["issue"] != note:
            with open_db() as conn:
                conn.execute(
                    "UPDATE quanta_paper SET issue=? WHERE id=? AND revision=?",
                    (note, sid, row["revision"]),
                )
        return
    seed = json.loads(row["bars"])
    overlap = next((b for b in feed if b["time"] == seed[-1]["time"]), None)
    if overlap is None:
        raise ValueError("Nguồn thiếu đoạn nối với nến đã lưu.")
    if any(overlap[key] != seed[-1][key] for key in ("open", "high", "low", "close")):
        raise ValueError("Nguồn đã điều chỉnh giá lịch sử; cần đối chiếu trước khi tiếp tục khớp.")
    warmup_gap = [b for b in feed if seed[-1]["time"] < b["time"] <= row["cursor"]]
    start_index = len(seed) + len(warmup_gap)
    prior_open = json.loads(row["account"]).get("lastOpen")
    if prior_open and (
        newer[0]["time"] != prior_open["time"] or newer[0]["open"] != prior_open["price"]
    ):
        raise ValueError("Chờ nến đóng khớp với giá mở cửa đã xử lý.")
    merged = seed + warmup_gap + newer
    change = market.calculate(
        dict(
            mode="advance",
            code=row["code"],
            account=json.loads(row["account"]),
            bars=merged,
            startIndex=start_index,
            status=row["status"],
            signalAfter=row["signal_after"],
            slippageBps=json.loads(row["manifest"])["assumptions"]["slippageBps"],
            dailyV2=json.loads(row["manifest"])["assumptions"].get("dailyV2", False),
        )
    )
    curve = change["curve"]
    cursor = curve[-1]["time"]
    for event in change["events"]:
        event["recordedAt"] = at.isoformat()
    with open_db() as conn:
        conn.execute(
            """UPDATE quanta_paper SET account=?,events=?,curve=?,bars=?,cursor=?,status=?,
            updated_at=?,issue=NULL,revision=revision+1 WHERE id=? AND revision=?""",
            (
                encode(change["account"]),
                encode(json.loads(row["events"]) + change["events"]),
                encode(json.loads(row["curve"]) + curve),
                encode(merged[: start_index + len(curve)]),
                cursor,
                "ended" if change["ended"] else row["status"],
                at.isoformat(),
                sid,
                row["revision"],
            ),
        )


def observe_open(sid, bar, at, latest_closed):
    """Fill an outstanding order once the provider reports the next actual opening price."""
    if bar is None:
        return
    with open_db() as conn:
        row = conn.execute(
            """SELECT p.*, b.manifest FROM quanta_paper p
               JOIN quanta_backtests b ON b.id=p.backtest_id
               WHERE p.id=? AND p.status IN ('running','paused','closing') AND p.cursor<?""",
            (sid, bar["time"]),
        ).fetchone()
    if not row or row["cursor"] < latest_closed:
        return
    if json.loads(row["manifest"])["assumptions"].get("dailyV2") and not (
        isinstance(bar.get("volume"), (int, float)) and bar["volume"] > 0
    ):
        return
    account = json.loads(row["account"])
    if account.get("lastOpen", {}).get("time") == bar["time"]:
        return
    if account.get("lastOpen") and account["lastOpen"]["time"] != bar["time"]:
        raise ValueError("Chờ nến đóng sau lần khớp mở cửa trước.")
    if not account["pending"] and not account["position"]:
        return
    result = market.calculate(
        dict(
            mode="open",
            account=account,
            bar=bar,
            index=len(json.loads(row["bars"])),
            slippageBps=json.loads(row["manifest"])["assumptions"]["slippageBps"],
            dailyV2=json.loads(row["manifest"])["assumptions"].get("dailyV2", False),
        )
    )
    for event in result["events"]:
        event["recordedAt"] = at.isoformat()
    status = (
        "ended"
        if row["status"] == "closing" and not result["account"]["position"]
        else row["status"]
    )
    with open_db() as conn:
        conn.execute(
            """UPDATE quanta_paper SET account=?,events=?,status=?,updated_at=?,issue=NULL,
            revision=revision+1 WHERE id=? AND revision=?""",
            (
                encode(result["account"]),
                encode(json.loads(row["events"]) + result["events"]),
                status,
                at.isoformat(),
                sid,
                row["revision"],
            ),
        )


def control(owner, sid, req):
    at = market.now()
    with open_db() as conn:
        conn.execute("BEGIN IMMEDIATE")
        row = owned(conn, "quanta_paper", owner, sid)
        if req.revision != row["revision"]:
            raise ValueError("Trạng thái đã thay đổi. Hãy tải lại phiên chạy.")
        status, cut = row["status"], row["signal_after"]
        account, events = json.loads(row["account"]), json.loads(row["events"])
        action = req.action
        if (
            (action == "pause" and status != "running")
            or (action == "resume" and status != "paused")
            or status in ("closing", "ended")
        ):
            raise ValueError("Hành động không phù hợp với trạng thái hiện tại.")
        if account["pending"]:
            events.append({**account["pending"], "time": at.isoformat(), "type": "cancelled"})
            account["pending"] = None
        if action == "pause":
            status = "paused"
        elif action == "resume":
            status, cut = "running", market.cutoff(at)
        else:
            status = "ended"
            if action == "liquidate" and account["position"]:
                status = "closing"
                account["pending"] = {
                    "side": "sell",
                    "signalTime": (
                        market.cutoff(at)
                        if at.astimezone(market.VN).hour < 9
                        else at.astimezone(market.VN).date().isoformat()
                    ),
                    "rule": "Kết thúc và bán vị thế",
                }
        events.append({"type": action, "time": at.isoformat()})
        conn.execute(
            """UPDATE quanta_paper SET status=?,signal_after=?,account=?,events=?,updated_at=?,
            revision=revision+1 WHERE id=? AND owner=?""",
            (status, cut, encode(account), encode(events), at.isoformat(), sid, owner),
        )
    return session(owner, sid)
