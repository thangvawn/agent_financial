"""Quant AI Copilot service combining deterministic TA computation with optional LLM synthesis."""
from __future__ import annotations

import json
import os
import re
from typing import Any

import httpx
from starlette.concurrency import run_in_threadpool

from risk_dashboard.modules.pro_lab.application.quanta_market import calculate as run_quanta

from .quant_ema_evidence import describe_ema_evidence, has_valid_close, requested_ema_evidence

OPENAI_URL = "https://api.openai.com/v1/chat/completions"


def simulation_model():
    return os.getenv("OPENAI_MODEL") or "gpt-6-luna"


def compute_bar_snapshot(bars: list[dict[str, Any]], prompt: str = "", ema_prefix: dict | None = None) -> dict[str, Any]:
    """Compute grounded price, trend, RSI(14) and support/resistance metrics from OHLCV bars."""
    ema = requested_ema_evidence(prompt, bars, ema_prefix)
    requested = {"ema": ema} if ema is not None else {}
    if not bars or not has_valid_close(bars[-1]):
        return {"count": 0, **requested}
    bars = [bar for bar in bars if has_valid_close(bar)]
    closes = [float(b["close"]) for b in bars if b.get("close") is not None]
    highs = [float(b.get("high") or b["close"]) for b in bars]
    lows = [float(b.get("low") or b["close"]) for b in bars]
    vols = [float(b.get("volume") or 0.0) for b in bars]
    if not closes:
        return {"count": 0}

    last = closes[-1]
    prev = closes[-2] if len(closes) > 1 else last
    sma20 = sum(closes[-20:]) / min(len(closes), 20)
    avg_vol = sum(vols[-20:]) / max(1, min(len(vols), 20))
    rsi14 = None
    if len(closes) > 14:
        changes = [current - previous for previous, current in zip(closes, closes[1:])]
        gain = sum(max(0.0, d) for d in changes[:14]) / 14
        loss = sum(max(0.0, -d) for d in changes[:14]) / 14
        for delta in changes[14:]:
            gain = (gain * 13 + max(0.0, delta)) / 14
            loss = (loss * 13 + max(0.0, -delta)) / 14
        rsi14 = (100 - 100 / (1 + gain / loss)) if loss else (100 if gain else 50)
    trend = "Tăng" if last >= sma20 * 1.01 else ("Giảm" if last <= sma20 * 0.99 else "Đi ngang")
    return {
        **requested,
        "count": len(closes),
        "last": round(last, 2),
        "change_pct": round(((last - prev) / prev * 100.0) if prev else 0.0, 2),
        "sma20": round(sma20, 2),
        "support": round(min(lows[-30:]), 2),
        "resistance": round(max(highs[-30:]), 2),
        "rsi14": round(rsi14, 1) if rsi14 is not None else None,
        "vol_ratio": round(vols[-1] / avg_vol, 2) if avg_vol > 0 else 1.0,
        "trend": trend,
    }


def _fallback_response(req: dict[str, Any], snap: dict[str, Any]) -> dict[str, Any]:
    ticker = req.get("ticker", "FPT")
    prompt = str(req.get("prompt", "")).lower()
    action = str(req.get("action_type", "")).lower()
    pos = req.get("position") or {}
    held = int(pos.get("quantity") or 0)

    if action == "optimize":
        return {"source": "quant_engine", "mode": "analysis", "answer": "Cần model để sửa chiến lược hiện tại. Bạn có thể kiểm định nguyên bản trong Studio."}
    if action == "strategy":
        use_rsi = "rsi" in prompt or "quá bán" in prompt
        # Generic presets apply only when the user asks for a preset. Custom
        # conditions must not be silently replaced when the provider is offline.
        preset = re.fullmatch(
            r"(?:(?:viết|tạo|lập|sinh) (?:một )?(?:chiến lược|mẫu)|(?:write|create) (?:a )?strategy) "
            r"(?:rsi(?: quá bán)?|ema)(?: (?:cho|for) [\w.-]+)?[.!]?", prompt.strip(),
        )
        if not preset or use_rsi == ("ema" in prompt):
            return {"source":"quant_engine", "mode":"analysis", "answer":"Bộ quy tắc dự phòng chưa chuyển được đầy đủ các điều kiện này. Bạn có thể tách rõ phần mua, phần bán và tỷ trọng hoặc thử lại khi model kết nối."}
        dsl = (
            f'strategy "{ticker} RSI Reversion"\nparams:\n  rsi_low = 32 in [20..45]\n  rsi_high = 68 in [55..85]\n  risk_size = 25pct in [10pct..50pct]\ndetect:\n  r = rsi(market.close, 14)\nact:\n  when r < rsi_low and not position.is_long:\n    enter long with wnav risk_size\n  when position.is_long and r > rsi_high:\n    close long\n'
            if use_rsi
            else f'strategy "{ticker} Momentum EMA"\nparams:\n  fast_len = 13 in [5..40]\n  slow_len = 34 in [15..120]\n  tp_pct = 9pct in [3pct..25pct]\n  sl_pct = 4.5pct in [2pct..12pct]\ndetect:\n  fast = ema(market.close, fast_len)\n  slow = ema(market.close, slow_len)\n  vol_avg = sma(market.volume, 20)\n  setup = fast crossover slow and market.volume > vol_avg * 1.1\nact:\n  when setup and not position.is_long:\n    enter long with wnav 30pct\n  when position.is_long and (gain >= tp_pct or loss >= sl_pct):\n    close long\n'
        )
        return {
            "source": "quant_engine",
            "mode": "strategy",
            "answer": f"Mẫu {'RSI quá bán / quá mua' if use_rsi else 'EMA và khối lượng'} cho {ticker} dùng các ngưỡng mặc định. Đối chiếu các tham số trước khi chạy.",
            "bullets": [
                f"Giá hiện tại {snap.get('last', '—'):,} đ · Hỗ trợ {snap.get('support', '—'):,} đ · Kháng cự {snap.get('resistance', '—'):,} đ" if snap.get("count") else "Sẵn sàng chạy backtest theo dữ liệu lịch sử đã tải",
                "Tuân thủ lô chẵn 100 cp, T+2 và phí giao dịch thị trường Việt Nam",
            ],
            "suggested_dsl": dsl,
            "suggested_order": None,
        }

    if not snap.get("count"):
        return {
            "source": "quant_engine",
            "mode": "analysis",
            "answer": f"Chưa có dữ liệu nến cho {ticker}. Vui lòng chọn khoảng dữ liệu khác hoặc thử lại sau khi bảng giá tải xong.",
            "bullets": [],
            "suggested_dsl": None,
            "suggested_order": None,
        }

    if action != "order_idea":
        rsi = snap["rsi14"]
        indicator = f"RSI(14): {rsi:g}" if rsi is not None else "RSI(14): cần tối thiểu 15 nến"
        answer = f"{ticker} · {indicator}. Giá đóng cửa gần nhất: {snap['last']:,.0f} đ."
        ema = snap.get("ema")
        if ema is not None:
            answer = f"{ticker} · {describe_ema_evidence(ema)}"
            if "rsi" in prompt:
                answer += f" {indicator}."
        return {"source": "quant_engine", "mode": "analysis", "answer": answer,
                "bullets": [], "suggested_dsl": None, "suggested_order": None}

    lo_buy = int(round(snap["support"] * 1.005))
    lo_sell = int(round(snap["resistance"] * 0.995))
    sl_price = int(round(lo_buy * 0.955))
    tp_price = int(round(lo_buy * 1.08))
    side = "SELL" if held > 0 and ("bán" in prompt or "chốt" in prompt or (snap["rsi14"] or 0) >= 68) else "BUY"
    suggested_price = lo_sell if side == "SELL" else lo_buy
    bullets = [
        f"Xu hướng ngắn hạn: {snap['trend']} (so với SMA20 {snap['sma20']:,.0f} đ) · RSI(14): {snap['rsi14'] if snap['rsi14'] is not None else 'chưa đủ nến'}",
        f"Vùng hỗ trợ 30 phiên: {snap['support']:,.0f} đ · Kháng cự: {snap['resistance']:,.0f} đ · Khối lượng {snap['vol_ratio']}x TB20",
    ]
    if held > 0:
        avg_cost = float(pos.get("avg_cost") or snap["last"])
        pnl_pct = ((snap["last"] - avg_cost) / avg_cost * 100.0) if avg_cost > 0 else 0.0
        bullets.append(f"Vị thế đang giữ: {held:,} cp {ticker} (giá vốn {avg_cost:,.0f} đ · tạm tính {pnl_pct:+.2f}%)")

    return {
        "source": "quant_engine",
        "mode": "order_idea",
        "answer": f"{ticker} đang ở {snap['last']:,.0f} đ ({snap['change_pct']:+.2f}%), xu hướng {snap['trend'].lower()}. Vùng {'chốt lời/giảm tỷ trọng' if side == 'SELL' else 'canh mua tham khảo'} quanh {suggested_price:,.0f} đ (cắt lỗ tham khảo {sl_price:,.0f} đ).",
        "bullets": bullets,
        "suggested_dsl": None,
        "suggested_order": {
            "side": side,
            "orderType": "LO",
            "limitPrice": suggested_price,
            "stopLoss": sl_price,
            "takeProfit": tp_price,
        },
    }


async def run_quant_copilot(req: dict[str, Any], *, history: list[dict[str, str]] | None = None) -> dict[str, Any]:
    """Execute grounded Quant Agent prompt via OpenAI when configured, else deterministic Quant Engine."""
    action = req.get("action_type") or "analyze"
    prompt = req.get("prompt", "")
    compiled = None
    if action in {"analyze", "strategy"}:
        try:
            rule = await run_in_threadpool(run_quanta, {"mode": "chat_rule", "prompt": prompt})
            compiled = rule["strategy"]
            if compiled or rule["intent"]:
                action = "strategy"
        except (ValueError, RuntimeError):
            # An unavailable compiler should not interrupt an ordinary chat.
            pass
    req = {**req, "action_type": action}
    snap = compute_bar_snapshot(
        req.get("bars") or [], prompt=prompt if action == "analyze" else "",
        ema_prefix=req.get("ema_prefix"),
    )
    api_key = os.getenv("OPENAI_API_KEY", "").strip()

    def fallback():
        if compiled:
            return {**compiled, "source": "quant_engine"}
        return _fallback_response(req, snap)

    if not api_key:
        return fallback()

    system_msg = (
        "Bạn là Quant Agent trong Northstar Finance Lab. Trả lời tiếng Việt. "
        "JSON gồm answer, mode, bullets, suggested_dsl, suggested_order. "
        "Với analyze: trả mode=analysis, giải thích từ snapshot; cả hai gợi ý đều null. "
        "Nếu snapshot.ema có dữ liệu, dùng current và previous trên cửa sổ nến đã gửi. "
        "Trong pairs, cross=none nghĩa là không có giao cắt ở nến cuối; null nghĩa là thiếu dữ liệu. "
        "Với strategy: người dùng đang mô tả điều kiện để viết quy tắc, không hỏi tín hiệu hôm nay. "
        "Có thể viết chiến lược dù không có nến. Không dùng kết quả backtest của chiến lược cũ cho quy tắc mới. "
        "Khi có compiled_strategy, Quanta đã tạo mã từ quy tắc chính xác. Trả mode=strategy, suggested_dsl=null; "
        "trong answer viết một câu hướng dẫn bấm Chạy chiến lược trên biểu đồ để đọc kết quả mô phỏng. Hai điều kiện đã có sẵn dưới câu trả lời. "
        "Nếu chưa có compiled_strategy: tạo suggested_dsl chạy được, không có hàng rào Markdown, "
        "giữ từng chu kỳ, điều kiện vào và thoát riêng; thiếu thông tin thiết yếu thì hỏi lại. "
        "Cú pháp ví dụ: detect:\n  fast = ema(market.close, 9)\n  slow = ema(market.close, 21)\n"
        "act:\n  when fast crossover slow and not position.is_long:\n    enter long with wnav 30pct\n"
        "  when fast crossunder slow and position.is_long:\n    close long. "
        "Dùng crossover/crossunder cho sự kiện cắt, > và < cho so sánh mức. "
        "Với optimize: chỉnh current_code theo yêu cầu. Với order_idea: trả mode=order_idea cùng suggested_order."
    )
    user_payload = {
        "prompt": req.get("prompt", ""),
        "action_type": req.get("action_type", "analyze"),
        "ticker": req.get("ticker", "FPT"),
        "interval": req.get("interval", "1d"),
        "snapshot": snap,
        "position": req.get("position"),
        "cash_balance": req.get("cash_balance"),
        "metrics": req.get("metrics"),
        "current_code": req.get("current_code") or "",
    }

    if compiled:
        user_payload["compiled_strategy"] = compiled["suggested_dsl"]
        # This standalone rule is complete; a previous rule or its metrics can
        # otherwise cause the explanation to refer to a different strategy.
        user_payload.pop("current_code")
        user_payload.pop("metrics")
        history = []

    try:
        async with httpx.AsyncClient(timeout=12.0) as client:
            resp = await client.post(
                OPENAI_URL,
                headers={"Authorization": f"Bearer {api_key}"},
                json={
                    "model": simulation_model(),
                    "max_completion_tokens": 2000,
                    "response_format": {"type": "json_object"},
                    "messages": [
                        {"role": "system", "content": system_msg},
                        *(history or []),
                        {"role": "user", "content": json.dumps(user_payload, ensure_ascii=False)},
                    ],
                },
            )
        if resp.status_code != 200:
            return fallback()
        parsed = json.loads(resp.json()["choices"][0]["message"]["content"])
        if not isinstance(parsed, dict) or not isinstance(parsed.get("answer"), str) or not parsed["answer"].strip():
            return fallback()
        mode = parsed.get("mode") or "analysis"
        answer = parsed["answer"].strip()
        if compiled:
            if mode != "strategy":
                return fallback()
            return {**compiled, "source": "openai", "model": simulation_model(), "answer": answer}
        dsl = parsed.get("suggested_dsl")
        order = parsed.get("suggested_order")
        if action == "analyze" and (mode != "analysis" or dsl or order):
            return fallback()
        if dsl and action in {"strategy", "optimize"}:
            try:
                if not isinstance(dsl, str) or len(dsl) > 20000:
                    raise ValueError("Định dạng mã không hợp lệ.")
                for indicator in ("rsi", "ema", "sma"):
                    if re.search(rf"\b{indicator}(?=\b|\d)", prompt, re.I) and not re.search(
                        rf"\b{indicator}\s*\(", dsl, re.I
                    ):
                        raise ValueError(f"Mã thiếu chỉ báo {indicator.upper()} trong yêu cầu.")
                await run_in_threadpool(run_quanta, {"mode": "validate", "code": dsl})
            except (RuntimeError, ValueError) as exc:
                return {"source": "openai", "model": simulation_model(), "mode": "analysis",
                        "answer": "Quanta chưa chạy được quy tắc đề xuất. " + str(exc)[:300]}
            mode = "strategy"
        if action in {"strategy", "optimize"}:
            order = None
            if not dsl:
                mode = "analysis"
        bullets = parsed.get("bullets")
        return {"source": "openai", "model": simulation_model(), "mode": mode, "answer": answer,
                "bullets": [v for v in bullets if isinstance(v, str)][:4] if isinstance(bullets, list) else [],
                "suggested_dsl": dsl if action in {"strategy", "optimize"} else None,
                "suggested_order": order if action == "order_idea" else None}
    except (httpx.HTTPError, KeyError, IndexError, TypeError, ValueError):
        return fallback()
