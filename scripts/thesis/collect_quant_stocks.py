"""Collect real stock-level backtest metrics (FPT, HPG, VCB) using Quanta engine."""
from __future__ import annotations

from datetime import datetime, timezone

from risk_dashboard.modules.pro_lab.application import quanta_market as market
from risk_dashboard.modules.pro_lab.autoquant import campaigns

SYMBOLS = ("FPT", "HPG", "VCB")
CAPITAL = 100_000_000.0
SLIPPAGE_BPS = 5.0

EMA95_CODE = """strategy "EMA(9,21) + Vol (95%)"
params:
  fast_len = 9 in [2..199]
  slow_len = 21 in [3..200]
  take_profit_pct = 8pct in [0.1pct..100pct]
  stop_loss_pct = 4pct in [0.1pct..100pct]
  trailing_stop = 2.5pct in [0.1pct..100pct]
  position_size = 95pct in [1pct..100pct]
detect:
  fast = ema(market.close, fast_len)
  slow = ema(market.close, slow_len)
  vol = sma(market.volume, 20)
  enter_rule = fast crossover slow and market.volume > vol * 1.2
act:
  when enter_rule and not position.is_long:
    enter long with wnav position_size
  when position.is_long and (gain >= take_profit_pct or loss >= stop_loss_pct or drawdown_from_peak >= trailing_stop):
    close long
render:
  panel main:
    line fast as "EMA nhanh" in cyan
    line slow as "EMA chậm" in amber"""


def _trim_metrics(m: dict) -> dict:
    keys = (
        "totalReturnPct", "cagr", "sharpe", "sortino", "maxDrawdown",
        "winRate", "profitFactor", "totalTrades", "winningTrades",
        "finalEquity", "avgHoldingDays", "riskFreeRate",
    )
    return {k: (round(float(m[k]), 4) if isinstance(m.get(k), (int, float)) else m.get(k)) for k in keys}


def _trim_curve(curve: list[dict]) -> list[dict]:
    return [{
        "time": p["time"],
        "equity": round(float(p["equity"]), 2),
        "benchmark": round(float(p["benchmark"]), 2),
        "close": round(float(p["close"]), 2),
    } for p in curve]


def _run_discovery(dev_bars: list[dict], all_bars: list[dict], fit_end: int, val_start: int, eval_start: int) -> list[dict]:
    plan = market.calculate({"mode": "discover_ideas", "bars": dev_bars})
    variants = []
    for hyp in plan.get("hypotheses", []):
        variants.extend(hyp.get("variants", []))
    if not variants:
        return []
    dev_res = market.calculate({
        "mode": "research_dev", "candidates": variants, "bars": dev_bars,
        "fitEnd": fit_end, "validationStart": val_start,
        "capital": CAPITAL, "slippageBps": SLIPPAGE_BPS,
    })
    best_by_hyp: dict[str, dict] = {}
    for trial in dev_res:
        hid = trial["id"].split("-")[0]
        cur = best_by_hyp.get(hid)
        if cur is None or (trial["validation"]["totalReturnPct"], trial["validation"]["sharpe"] or -999) > (
            cur["validation"]["totalReturnPct"], cur["validation"]["sharpe"] or -999
        ):
            best_by_hyp[hid] = trial
    picks = [v for v in variants if v["id"] in {t["id"] for t in best_by_hyp.values()}]
    if not picks:
        return []
    holdout = market.calculate({
        "mode": "research_holdout", "candidates": picks, "bars": all_bars,
        "evaluationStart": eval_start, "capital": CAPITAL, "slippageBps": SLIPPAGE_BPS,
    })
    return [{
        "id": h["id"],
        "metrics": _trim_metrics(h["result"]["metrics"]),
        "equity_curve": _trim_curve(h["result"]["equityCurve"]),
    } for h in holdout]


def collect_stock_metrics() -> dict:
    cands = campaigns.candidates()
    planned = market.calculate({"mode": "research_plan", "candidates": cands})
    out: dict[str, dict] = {}

    for sym in SYMBOLS:
        src, hist = market.history(sym, market.now())
        bars = [b for b in hist if "2023-07-01" <= b["time"] <= "2026-12-04"]
        dev_bars = [b for b in bars if b["time"] < "2025-01-01"]
        fit_end = int(len(dev_bars) * 0.6)
        val_start = fit_end + 1
        eval_start = len(dev_bars)

        dev_res = market.calculate({
            "mode": "research_dev", "candidates": planned, "bars": dev_bars,
            "fitEnd": fit_end, "validationStart": val_start,
            "capital": CAPITAL, "slippageBps": SLIPPAGE_BPS,
        })
        best_by_fam: dict[str, dict] = {}
        for t in dev_res:
            fam = t["id"].split("-")[0]
            cur = best_by_fam.get(fam)
            if cur is None or (t["validation"]["totalReturnPct"], t["validation"]["sharpe"] or -999) > (
                cur["validation"]["totalReturnPct"], cur["validation"]["sharpe"] or -999
            ):
                best_by_fam[fam] = t
        finalists = [c for c in planned if c["id"] in {v["id"] for v in best_by_fam.values()}]
        holdout_res = market.calculate({
            "mode": "research_holdout", "candidates": finalists, "bars": bars,
            "evaluationStart": eval_start, "capital": CAPITAL, "slippageBps": SLIPPAGE_BPS,
        })
        templates_holdout = [{
            "id": f["id"],
            "name": next((c["name"] for c in finalists if c["id"] == f["id"]), f["id"]),
            "metrics": _trim_metrics(f["result"]["metrics"]),
            "assumptions": f["result"]["assumptions"],
            "trades": f["result"]["trades"],
            "equity_curve": _trim_curve(f["result"]["equityCurve"]),
        } for f in holdout_res]

        discovery_holdout = _run_discovery(dev_bars, bars, fit_end, val_start, eval_start)

        # Standardized 95% allocation Quanta DSL backtest on Holdout (2025-2026) and Full (2024-2026)
        ema95_holdout = market.calculate({
            "mode": "backtest", "code": EMA95_CODE, "bars": bars,
            "evaluationStart": eval_start, "capital": CAPITAL, "slippageBps": SLIPPAGE_BPS, "dailyV2": True,
        })
        idx_2024 = next(i for i, b in enumerate(bars) if b["time"] >= "2024-01-01")
        ema95_full = market.calculate({
            "mode": "backtest", "code": EMA95_CODE, "bars": bars,
            "evaluationStart": idx_2024, "capital": CAPITAL, "slippageBps": SLIPPAGE_BPS, "dailyV2": True,
        })
        bh_holdout = (bars[-1]["close"] / bars[eval_start]["close"] - 1.0) * 100.0
        bh_full = (bars[-1]["close"] / bars[idx_2024]["close"] - 1.0) * 100.0

        out[sym] = {
            "source": src,
            "total_history_bars": len(hist),
            "history_range": [hist[0]["time"], hist[-1]["time"]],
            "dev_bars": len(dev_bars),
            "holdout_bars": len(bars) - eval_start,
            "holdout_range": [bars[eval_start]["time"], bars[-1]["time"]],
            "buy_hold_holdout_pct": round(float(bh_holdout), 2),
            "buy_hold_full_2024_2026_pct": round(float(bh_full), 2),
            "autoquant_templates_holdout": templates_holdout,
            "autoquant_discovery_holdout": discovery_holdout,
            "quanta_ema95_holdout": {
                "metrics": _trim_metrics(ema95_holdout["metrics"]),
                "trades": ema95_holdout["trades"],
                "equity_curve": _trim_curve(ema95_holdout["equityCurve"]),
            },
            "quanta_ema95_full_2024_2026": {
                "metrics": _trim_metrics(ema95_full["metrics"]),
                "trades_count": len(ema95_full["trades"]),
                "equity_curve": _trim_curve(ema95_full["equityCurve"]),
            },
        }
    return {
        "evaluated_at": datetime.now(timezone.utc).isoformat(),
        "assumptions": {
            "capital_vnd": CAPITAL, "buy_fee_rate": 0.0015, "sell_tax_fee_rate": 0.0025,
            "lot_size": 100, "settlement": "T+2.5 (earliest sell at open of T+3)", "slippage_bps": SLIPPAGE_BPS,
        },
        "symbols": out,
    }
