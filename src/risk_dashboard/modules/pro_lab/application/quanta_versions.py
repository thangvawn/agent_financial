"""Immutable account-owned versions and reproducible server-side backtests."""

from __future__ import annotations

import hashlib
import json
from uuid import NAMESPACE_URL, uuid4, uuid5

from risk_dashboard.platform.database import open_db

from . import quanta_market as market


def encode(obj):
    return json.dumps(obj, ensure_ascii=False, separators=(",", ":"), allow_nan=False)


def digest(obj):
    return hashlib.sha256(encode(obj).encode()).hexdigest()


def owned(conn, table, owner, item_id):
    row = conn.execute(f"SELECT * FROM {table} WHERE id=? AND owner=?", (item_id, owner)).fetchone()
    if row is None:
        raise LookupError("Không tìm thấy mục trong tài khoản này.")
    return row


def library(owner):
    with open_db() as conn:
        versions = [
            dict(r)
            for r in conn.execute(
                "SELECT * FROM quanta_versions WHERE owner=? "
                "ORDER BY created_at DESC, version DESC",
                (owner,),
            )
        ]
        tests = [
            dict(r)
            for r in conn.execute(
                "SELECT id,version_id,created_at,manifest FROM quanta_backtests "
                "WHERE owner=? ORDER BY created_at DESC",
                (owner,),
            )
        ]
    for test in tests:
        test["manifest"] = json.loads(test["manifest"])
    return {"versions": versions, "backtests": tests}


def detail(owner, test_id):
    with open_db() as conn:
        row = owned(conn, "quanta_backtests", owner, test_id)
        version = dict(owned(conn, "quanta_versions", owner, row["version_id"]))
    return {
        "id": row["id"],
        "version": version,
        **{key: json.loads(row[key]) for key in ("manifest", "bars", "result")},
    }


def _persist_version(conn, owner, req, at, operation):
    version_id = str(uuid5(NAMESPACE_URL, f"quanta:{owner}:{operation}:{req.request_id}"))
    base = (
        owned(conn, "quanta_versions", owner, str(req.base_version)) if req.base_version else None
    )
    family = base["strategy_id"] if base else version_id
    spec = (req.name, req.ticker, req.code)
    previous = conn.execute(
        "SELECT * FROM quanta_versions WHERE id=? AND owner=?", (version_id, owner)
    ).fetchone()
    if previous:
        if (previous["name"], previous["ticker"], previous["code"]) != spec or previous[
            "strategy_id"
        ] != family:
            raise ValueError("Yêu cầu đã dùng cho phiên bản khác.")
        return previous
    if base and (base["name"], base["ticker"], base["code"]) == spec:
        return base
    revision = conn.execute(
        "SELECT COALESCE(MAX(version),0)+1 FROM quanta_versions WHERE owner=? AND strategy_id=?",
        (owner, family),
    ).fetchone()[0]
    conn.execute(
        "INSERT INTO quanta_versions VALUES (?,?,?,?,?,?,?,?)",
        (version_id, owner, family, revision, *spec, at.isoformat()),
    )
    return owned(conn, "quanta_versions", owner, version_id)


def save_version(owner, req):
    market.calculate({"mode": "validate", "code": req.code})
    with open_db() as conn:
        conn.execute("BEGIN IMMEDIATE")
        return dict(_persist_version(conn, owner, req, market.now(), "save"))


def run_saved(owner, req):
    fingerprint = digest(req.model_dump(mode="json", exclude={"request_id"}))
    key = str(req.request_id)

    def existing(conn):
        row = conn.execute(
            "SELECT id,fingerprint FROM quanta_backtests WHERE owner=? AND request_id=?",
            (owner, key),
        ).fetchone()
        if row and row["fingerprint"] != fingerprint:
            raise ValueError("Yêu cầu đã được sử dụng với cấu hình khác.")
        return row["id"] if row else None

    with open_db() as conn:
        previous = existing(conn)
        if req.base_version:
            owned(conn, "quanta_versions", owner, str(req.base_version))
    if previous:
        return detail(owner, previous)
    at = market.now()
    if req.start > req.end or req.end.isoformat() > market.cutoff(at):
        raise ValueError("Chọn ngày bắt đầu và kết thúc trong các phiên đã đóng.")
    source, history = market.history(req.ticker, at)
    bars = [b for b in history if req.start.isoformat() <= b["time"] <= req.end.isoformat()]
    if len(bars) < 2:
        raise ValueError("Khoảng đã chọn cần ít nhất hai nến ngày.")
    result = market.calculate(
        dict(
            mode="backtest",
            code=req.code,
            bars=bars,
            capital=req.capital,
            slippageBps=req.slippage_bps,
        )
    )
    manifest = dict(
        source=source,
        dataset_hash=digest(bars),
        start=bars[0]["time"],
        end=bars[-1]["time"],
        requested_start=req.start.isoformat(),
        requested_end=req.end.isoformat(),
        bar_count=len(bars),
        capital=req.capital,
        engine="quanta-daily-v2",
        benchmark="buy_hold_same_symbol",
        assumptions=result["assumptions"],
    )
    with open_db() as conn:
        conn.execute("BEGIN IMMEDIATE")
        test_id = existing(conn)
        if not test_id:
            version_id = _persist_version(conn, owner, req, at, "backtest")["id"]
            test_id = str(uuid4())
            conn.execute(
                "INSERT INTO quanta_backtests VALUES (?,?,?,?,?,?,?,?,?)",
                (
                    test_id,
                    owner,
                    version_id,
                    key,
                    fingerprint,
                    at.isoformat(),
                    encode(manifest),
                    encode(bars),
                    encode(result),
                ),
            )
    return detail(owner, test_id)
