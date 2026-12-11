"""Account-owned, frozen AutoQuant studies. All trades are evaluated by Quanta."""
from __future__ import annotations

import json
from dataclasses import dataclass
from datetime import timedelta
from types import SimpleNamespace
from uuid import NAMESPACE_URL, uuid4, uuid5

from risk_dashboard.platform.database import open_db
from risk_dashboard.modules.pro_lab.application import quanta_market as market
from risk_dashboard.modules.pro_lab.application.quanta_versions import digest, encode, owned, _persist_version
from .office_hypotheses import get_draft
from .search import fold_boundaries, generate_candidates

VERSION = "autoquant-vn-1"
ENGINE = "quanta-daily-v2"
FAMILIES = {"ema": "EMA", "ema_volume": "EMA + khối lượng", "rsi": "RSI"}
FOLD = SimpleNamespace(validation_folds=1, min_validation_bars=30, validation_gap_bars=1)
MECHANISM_METHOD = "quanta-mechanism-discovery-v2"
MECHANISM_POLICY = {
    "id": "quanta-mechanism-validation-v1",
    "label": "Xác thực sau chi phí trên hai giai đoạn",
    "explanation": (
        "Cần ít nhất 3 lệnh đóng và tổng lãi đã chốt vẫn dương khi bỏ lệnh tốt nhất. "
        "Mỗi nửa kỳ dùng tài khoản mới, cần có lệnh đóng và lợi suất dương. "
        "Lợi suất toàn kỳ phải cao hơn mức tốt hơn giữa tiền mặt và mua giữ cùng tỷ trọng "
        "ít nhất 0,10 điểm %. Khi tăng trượt giá thêm 10 bps mỗi chiều, tài khoản và "
        "các lệnh đã đóng vẫn phải có lãi. Trong mỗi nhóm đạt chuẩn, ưu tiên lợi suất "
        "của nửa kỳ yếu nhất, sau đó lợi suất khi tăng trượt giá rồi đến chênh lệch so với nền."
    ),
    "window_count": 2, "min_closed_trades": 3, "min_excess_pp": 0.1,
    "extra_slippage_bps": 10, "cash_return_pct": 0,
}


@dataclass(frozen=True)
class IntRange:
    name: str
    min_val: int
    max_val: int
    step: int
    default_val: int
    param_type: str = "int"


class HoldoutConflict(ValueError):
    pass


def candidates():
    trials = []
    for family, label in FAMILIES.items():
        grid = ([IntRange("rsi", 10, 18, 4, 14), IntRange("oversold", 25, 35, 5, 30)]
                if family == "rsi" else [IntRange("fast", 7, 13, 2, 9), IntRange("slow", 21, 35, 7, 21)])
        for n, params in enumerate(generate_candidates(grid, 4, seed=42), 1):
            name = label + " " + "/".join(map(str, params.values()))
            trials.append({"id": f"{family}-{n}", "family": family, "name": name, "params": params})
    return trials


def _view(row):
    return {"id": row["id"], "ticker": row["ticker"], "config": json.loads(row["config"]),
            "source": row["source"], "dataset_hash": row["dataset_hash"], "created_at": row["created_at"],
            "result": json.loads(row["result"]) if row["result"] else None}


def visible_record(conn, owner, study):
    row = owned(conn, "quanta_research", owner, study)
    if row["removed_at"] is not None:
        raise LookupError("Nghiên cứu đã bị xóa khỏi lịch sử.")
    return row


def remove(owner, study):
    with open_db() as conn:
        conn.execute("BEGIN IMMEDIATE")
        owned(conn, "quanta_research", owner, study)
        conn.execute("UPDATE quanta_research SET removed_at=COALESCE(removed_at, ?) WHERE id=? AND owner=?",
                     (market.now().isoformat(), study, owner))
    return {"id": study}


def detail(owner, study):
    with open_db() as conn:
        return _view(visible_record(conn, owner, study))


def inputs(owner, study):
    with open_db() as conn:
        row = visible_record(conn, owner, study)
        return {**_view(row), "bars": json.loads(row["bars"])}


def library(owner):
    with open_db() as conn:
        rows = conn.execute("""SELECT id,ticker,created_at,holdout_start,holdout_end,
            result IS NOT NULL AS completed, COALESCE(json_extract(config,'$.generation'),'templates') AS generation
            FROM quanta_research WHERE owner=? AND removed_at IS NULL
            ORDER BY created_at DESC""", (owner,))
        return {"items": [dict(r) for r in rows]}


def _check_dates(req):
    if req.generation != "discovery" and req.risk_budget_pct != 0.75:
        raise ValueError("Ngân sách rủi ro chỉ áp dụng khi tự sinh chiến lược.")
    if (req.generation == "office") != bool(req.office_draft):
        raise ValueError("Chọn đúng bản giả thuyết Office để kiểm định.")
    if req.idea_signature and req.generation != "discovery":
        raise ValueError("Chỉ phương pháp tự sinh ý tưởng có chữ ký bản xem trước.")
    if not req.start < req.holdout_start < req.end or req.end > req.start + timedelta(days=366 * 5):
        raise ValueError("Chọn ba mốc tăng dần trong khoảng tối đa 5 năm.")
    if req.end.isoformat() > market.cutoff(market.now()):
        raise ValueError("Ngày kết thúc phải là phiên đã đóng.")


def _data(req, *, include_holdout):
    source, history = market.history(req.ticker, market.now())
    start, holdout, end = req.start.isoformat(), req.holdout_start.isoformat(), req.end.isoformat()
    bars = [b for b in history if start <= b["time"] <= end and (include_holdout or b["time"] < holdout)]
    split = sum(b["time"] < holdout for b in bars)
    if split < 120 or (include_holdout and len(bars) - split < 40):
        raise ValueError("Cần ít nhất 120 nến phát triển và 40 nến ngoài mẫu để kiểm định.")
    fit_end, valid_start, _ = fold_boundaries(split, FOLD)[0]
    return source, bars, split, fit_end, valid_start


def _discover(training, req):
    plan = market.calculate({"mode": "discover_ideas", "bars": training,
                             "capital": req.capital, "slippageBps": req.slippage_bps,
                             "riskBudgetPct": req.risk_budget_pct})
    if plan.get("method") == MECHANISM_METHOD:
        plan["validation_policy"] = dict(MECHANISM_POLICY)
    plan["signature"] = digest({"training_hash": digest(training), "plan": plan})
    return plan


def preview_ideas(req):
    _check_dates(req)
    if req.generation == "office":
        raise ValueError("Dùng quy tắc đã xem trước trong bản giả thuyết Office.")
    source, bars, _, fit_end, _ = _data(req, include_holdout=False)
    return {"ticker": req.ticker, "source": source, **_discover(bars[:fit_end], req)}


def _check_preview(req, config, *, reserved=False):
    if req.idea_signature and req.idea_signature != config.get("discovery", {}).get("signature"):
        if reserved:
            raise HoldoutConflict("Bản xem trước khác quy tắc đã khóa cho kỳ ngoài mẫu này. Mở nghiên cứu đã lưu hoặc chọn kỳ ngoài mẫu khác.")
        raise HoldoutConflict("Dữ liệu hoặc quy tắc đã thay đổi. Hãy sinh lại ý tưởng trước khi kiểm định.")


def _reservation(owner, req):
    _check_dates(req)
    # Keep fingerprints of existing template studies stable across the API upgrade.
    spec = req.model_dump(mode="json", exclude={"generation", "idea_signature", "office_draft", "risk_budget_pct"})
    if req.risk_budget_pct != 0.75:
        spec["risk_budget_pct"] = req.risk_budget_pct
    draft = None
    if req.generation == "office":
        draft = get_draft(owner, str(req.office_draft))
        if draft["source"]["ticker"] != req.ticker:
            raise ValueError("Mã kiểm định phải trùng mã tài sản trong báo cáo Office.")
        spec["office_draft"] = draft["id"]
    if req.generation != "templates":
        spec["generation"] = req.generation
    token = digest({"version": VERSION, **spec})
    with open_db() as conn:
        existing = conn.execute("SELECT * FROM quanta_research WHERE owner=? AND fingerprint=?", (owner, token)).fetchone()
        if existing:
            if existing["removed_at"] is not None:
                raise HoldoutConflict("Nghiên cứu đã xóa từng dùng kỳ ngoài mẫu này. Hãy chọn kỳ khác.")
            _check_preview(req, json.loads(existing["config"]), reserved=True)
            return existing
    source, bars, split, fit_end, valid_start = _data(req, include_holdout=True)
    config = {**spec, "version": VERSION, "engine": ENGINE, "split": split,
              "fit_end": fit_end, "validation_start": valid_start}
    if draft:
        minimum = draft.get("minimum_fit_bars")
        if minimum is None:
            minimum = market.calculate({"mode":"validate","code":draft["rule"]["code"]})["warmup"] + 1
        if fit_end < minimum:
            raise ValueError(f"Quy tắc cần {minimum} nến huấn luyện, kỳ đã chọn có {fit_end}. Lùi ngày bắt đầu phát triển trước khi kiểm định.")
        rule = draft["rule"]
        config["office"] = draft
        config["candidates"] = [{"id":"office-rule", "family":"office", "name":rule["name"], "code":rule["code"]}]
    elif req.generation == "discovery":
        plan = _discover(bars[:fit_end], req)
        config["candidates"] = plan.pop("candidates")
        config["discovery"] = plan
        _check_preview(req, config)
        if not config["candidates"]:
            raise ValueError("Chưa tìm được ý tưởng đủ điều kiện. " + (
                plan.get("empty_message") or "Mở bản xem trước để kiểm tra dữ liệu huấn luyện."
            ))
    else:
        config["candidates"] = market.calculate({"mode": "research_plan", "candidates": candidates()})
    study = str(uuid4())
    with open_db() as conn:
        conn.execute("BEGIN IMMEDIATE")
        existing = conn.execute("SELECT * FROM quanta_research WHERE owner=? AND fingerprint=?", (owner, token)).fetchone()
        if existing:
            if existing["removed_at"] is not None:
                raise HoldoutConflict("Nghiên cứu đã xóa từng dùng kỳ ngoài mẫu này. Hãy chọn kỳ khác.")
            _check_preview(req, json.loads(existing["config"]), reserved=True)
            return existing
        overlap = conn.execute("""SELECT id FROM quanta_research WHERE owner=? AND ticker=?
            AND holdout_start<=? AND holdout_end>=?""", (owner, req.ticker, spec["end"], spec["holdout_start"])).fetchone()
        if overlap:
            raise HoldoutConflict("Khoảng ngoài mẫu trùng với nghiên cứu đã khóa của mã này. Mở lần đã lưu hoặc chọn khoảng khác.")
        conn.execute("""INSERT INTO quanta_research
            (id,owner,ticker,fingerprint,holdout_start,holdout_end,config,source,bars,dataset_hash,created_at)
            VALUES (?,?,?,?,?,?,?,?,?,?,?)""",
            (study, owner, req.ticker, token, spec["holdout_start"], spec["end"], encode(config), source,
             encode(bars), digest(bars), market.now().isoformat()))
        return owned(conn, "quanta_research", owner, study)


def _rank(trial):
    checks = trial.get("validation_checks")
    if checks:
        return (min(w["net_return_pct"] for w in checks["windows"]),
                checks["stress_return_pct"], checks["excess_pp"])
    m = trial["validation"]
    return (m["totalTrades"] > 0, m["totalReturnPct"], -m["maxDrawdown"], trial["fit"]["totalReturnPct"])


def _validation_reason(trial, policy):
    checks = trial["validation_checks"]
    if checks["passed"]:
        return ("Đạt các ngưỡng và được chọn trong nhóm" if trial["selected"]
                else "Đạt các ngưỡng nhưng xếp sau biến thể cùng nhóm")
    failure = checks["failed_checks"][0]
    if failure == "closed_trades":
        return f"Chỉ đóng {checks['closed_trades']}/{policy['min_closed_trades']} lệnh cần có trong kỳ xác thực."
    if failure == "economic_hurdle":
        return (f"Lợi suất ròng {checks['net_return_pct']:.2f}% thấp hơn ngưỡng "
                f"{checks['required_return_pct']:.2f}% sau khi đối chiếu tiền mặt và mua giữ.")
    if failure == "stable_windows":
        windows = (f"{w['net_return_pct']:.2f}% ({w['closed_trades']} lệnh đóng)" for w in checks["windows"])
        return "Hai nửa kỳ chưa cùng đạt lợi suất dương và có lệnh đóng: " + ", ".join(windows) + "."
    if failure == "realized_without_best":
        return (f"Bỏ lệnh có lãi cao nhất, các lệnh còn lại đóng góp "
                f"{checks['realized_without_best_pct']:.2f}% vốn ban đầu.")
    return (f"Ở trượt giá {checks['stress_slippage_bps']:g} bps mỗi chiều, lợi suất tài khoản "
            f"{checks['stress_return_pct']:.2f}%, lãi/lỗ đã chốt {checks['stress_realized_pct']:.2f}% vốn.")


def run(owner, req):
    row = _reservation(owner, req)
    if row["result"]:
        return _view(row)
    config, bars = json.loads(row["config"]), json.loads(row["bars"])
    split, study = config["split"], row["id"]
    options = {"capital": config["capital"], "slippageBps": config["slippage_bps"]}
    specs = config["candidates"]
    discovery = config.get("discovery", {})
    policy = discovery["validation_policy"] if discovery.get("method") == MECHANISM_METHOD else None
    # No holdout candles enter parameter selection. Freeze a winner per mechanism.
    dev = market.calculate(dict(mode="research_dev", bars=bars[:split], candidates=specs,
                                fitEnd=config["fit_end"], validationStart=config["validation_start"],
                                measureIdeas="discovery" in config and not policy, validationPolicy=policy, **options))
    by_id = {x["id"]: x for x in specs}
    trials = [{**by_id[t["id"]], **t} for t in dev]
    winners = []
    for family in dict.fromkeys(t["family"] for t in trials):
        family_trials = [t for t in trials if t["family"] == family]
        if policy:
            family_trials = [t for t in family_trials if t["validation_checks"]["passed"]]
        elif "discovery" in config:
            family_trials = [t for t in family_trials if t["validation"]["totalTrades"] > 0]
        if family_trials:
            winners.append(max(family_trials, key=_rank))
    ids = {t["id"] for t in winners}
    for t in trials:
        t["selected"] = t["id"] in ids
        if policy:
            t["reason"] = _validation_reason(t, policy)
            continue
        t["reason"] = ("Quy tắc cố định từ báo cáo" if "office" in config else "Được chọn trong nhóm" if t["selected"] else
                       "Chưa có lệnh đóng khi xác thực" if not t["validation"]["totalTrades"] else
                       "Xếp sau theo tiêu chí xác thực")
    evaluated = []
    if winners:
        evaluated = market.calculate(dict(mode="research_holdout", bars=bars, evaluationStart=split,
                                          candidates=[by_id[t["id"]] for t in winners],
                                          measureIdeas="discovery" in config and not policy, validationPolicy=policy, **options))
    scored = bars[split:]
    with open_db() as conn:
        conn.execute("BEGIN IMMEDIATE")
        current = visible_record(conn, owner, study)
        if current["result"]:
            return _view(current)
        finalists = []
        for item in evaluated:
            spec, result = by_id[item["id"]], item["result"]
            key = str(uuid5(NAMESPACE_URL, study + ":" + spec["id"]))
            draft = SimpleNamespace(name=spec["name"], code=item["code"], ticker=req.ticker, base_version=None, request_id=key)
            ver = _persist_version(conn, owner, draft, market.now(), "autoquant")
            test = str(uuid4())
            manifest = dict(engine=ENGINE, source=row["source"], dataset_hash=digest(scored),
                            start=scored[0]["time"], end=scored[-1]["time"], requested_start=config["holdout_start"],
                            requested_end=config["end"], bar_count=len(scored), capital=config["capital"],
                            benchmark="buy_hold_same_symbol", assumptions=result["assumptions"],
                            research_id=study, candidate=spec["id"], warmup_bar_count=split,
                            research_dataset_hash=row["dataset_hash"])
            # The complete warm-up prefix remains in the immutable research snapshot.
            for plot in result["plots"]:
                plot["values"] = plot["values"][split:]
            conn.execute("INSERT INTO quanta_backtests VALUES (?,?,?,?,?,?,?,?,?)",
                         (test, owner, ver["id"], key, digest(manifest), row["created_at"], encode(manifest), encode(scored), encode(result)))
            hypothesis_test = {"event_study": item["event_study"]} if "event_study" in item else {}
            if "benchmark_return_pct" in item:
                hypothesis_test["benchmark_return_pct"] = item["benchmark_return_pct"]
            finalists.append({**spec, **hypothesis_test, "code": item["code"], "backtest_id": test, "version_id": ver["id"], "metrics": result["metrics"],
                              "equity": [p["equity"] for p in result["equityCurve"]]})
        report = {"trials": trials, "finalists": finalists, "dates": [b["time"] for b in scored],
                  "benchmark": [options["capital"] * b["close"] / scored[0]["close"] for b in scored],
                  "training_from": bars[0]["time"], "fit_to": bars[config["fit_end"] - 1]["time"],
                  "validation_from": bars[config["validation_start"]]["time"], "validation_to": bars[split-1]["time"]}
        if policy:
            report["validation_policy"] = policy
        conn.execute("UPDATE quanta_research SET result=? WHERE id=?", (encode(report), study))
    return detail(owner, study)

def replay(owner, study, test_id):
    from risk_dashboard.modules.pro_lab.application.quanta_versions import detail as saved_backtest

    record = saved_backtest(owner, test_id)
    manifest = record["manifest"]
    if manifest.get("research_id") != study:
        raise LookupError("Backtest không thuộc nghiên cứu này.")
    with open_db() as conn:
        row = owned(conn, "quanta_research", owner, study)
        bars = json.loads(row["bars"])
    if digest(bars) != manifest["research_dataset_hash"]:
        raise ValueError("Dữ liệu đã thay đổi so với bản nghiên cứu.")
    split = manifest["warmup_bar_count"]
    result = market.calculate(dict(mode="backtest", code=record["version"]["code"], bars=bars,
                                   evaluationStart=split, capital=manifest["capital"],
                                   slippageBps=manifest["assumptions"]["slippageBps"]))
    for plot in result["plots"]:
        plot["values"] = plot["values"][split:]
    if digest(result) != digest(record["result"]):
        raise ValueError("Kết quả phát lại khác bản đã lưu. Hãy đối chiếu phiên bản bộ chạy.")
    return record
