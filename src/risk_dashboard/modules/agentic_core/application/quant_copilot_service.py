"""Quant AI Copilot service combining deterministic TA computation with optional LLM synthesis."""
from __future__ import annotations

import json
import os
import re
from typing import Any

import httpx

OPENAI_URL = "https://api.openai.com/v1/chat/completions"


def simulation_model():
    return os.getenv("OPENAI_MODEL") or "gpt-6-luna"


def compute_bar_snapshot(bars: list[dict[str, Any]]) -> dict[str, Any]:
    """Compute grounded price, trend, RSI(14) and support/resistance metrics from OHLCV bars."""
    if not bars:
        return {"count": 0}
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
        if use_rsi == ("ema" in prompt):
            return {"source":"quant_engine", "mode":"analysis", "answer":"Chế độ dự phòng hỗ trợ từng mẫu RSI hoặc EMA. Hãy chọn chỉ báo hoặc thử lại khi có model."}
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
        ema = re.search(r"\bema\s*\(?\s*(\d{1,3})\b", prompt)
        if ema:
            period = int(ema[1])
            closes = [float(bar["close"]) for bar in req.get("bars", []) if bar.get("close") is not None]
            if period > 0 and len(closes) >= period:
                value = closes[0]
                for close in closes[1:]:
                    value += 2 / (period + 1) * (close - value)
                answer += f" EMA({period}): {value:,.2f} đ."
            else:
                answer += " Chưa đủ nến hoặc chu kỳ EMA chưa hợp lệ."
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
    if action == "analyze" and re.search(
        r"\b(?:viết|tạo|sinh|lập|write|generate|create)\s+(?:(?:một|a|an)\s+)?(?:chiến lược|strategy|dsl|code)\b",
        req.get("prompt", ""), re.IGNORECASE,
    ):
        action = "strategy"
    req = {**req, "action_type": action}
    snap = compute_bar_snapshot(req.get("bars") or [])
    api_key = os.getenv("OPENAI_API_KEY", "").strip()
    if not api_key:
        return _fallback_response(req, snap)

    system_msg = (
        "Bạn là Quant AI Agent trong Northstar Finance Lab (tương tự LuxAlgo Vela Quant). "
        "Trả lời bằng tiếng Việt súc tích, chỉ dựa trên số liệu JSON được cung cấp (tuyệt đối không bịa giá). "
        "Với action_type=analyze, trả mode=analysis và giải thích chỉ báo theo snapshot, suggested_dsl và suggested_order đều null. "
        "Trả về JSON hợp lệ với các trường: answer (string), mode ('analysis'|'strategy'|'order_idea'), "
        "bullets (mảng 2-3 gạch đầu dòng ngắn), suggested_dsl (string hoặc null; nếu là code phải đúng cú pháp Quanta DSL có params:, detect:, act:), "
        "suggested_order (object {side:'BUY'|'SELL', orderType:'LO'|'MP', limitPrice:int, stopLoss:int, takeProfit:int} hoặc null)."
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
            return _fallback_response(req, snap)
        raw_content = resp.json()["choices"][0]["message"]["content"]
        parsed = json.loads(raw_content)
        if not isinstance(parsed.get("answer"), str) or not parsed["answer"].strip():
            return _fallback_response(req, snap)
        if action == "analyze" and (
            parsed.get("mode") not in (None, "analysis") or parsed.get("suggested_dsl") or parsed.get("suggested_order")
        ):
            return _fallback_response(req, snap)
        return {
            "source": "openai",
            "model": simulation_model(),
            "mode": parsed.get("mode") or "analysis",
            "answer": parsed["answer"].strip(),
            "bullets": list(parsed.get("bullets") or [])[:4],
            "suggested_dsl": parsed.get("suggested_dsl"),
            "suggested_order": parsed.get("suggested_order"),
        }
    except Exception:
        return _fallback_response(req, snap)
