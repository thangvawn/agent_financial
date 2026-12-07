"""Freeze an executable, account-owned interpretation of a selected Office excerpt."""

import json
import os
import re
import unicodedata
from typing import Literal, get_args
from uuid import NAMESPACE_URL, uuid5

import httpx
from pydantic import BaseModel, Field
from starlette.concurrency import run_in_threadpool

from risk_dashboard.platform.database import open_db

from ...agentic_core.application.quant_copilot_service import OPENAI_URL, simulation_model
from ..application import quanta_market as market
from ..application.quanta_versions import digest, encode, owned
from .office_rule_spec import OfficeRuleSpec

ResearchTicker = Literal["FPT", "HPG", "MWG", "SSI", "VCB", "VIC"]
SYMBOLS = get_args(ResearchTicker)


class SourceExcerpt(BaseModel):
    session_id: str = Field(pattern=r"^[a-z0-9-]{1,80}$")
    intent: Literal["interpret", "propose"] = "interpret"
    report_key: str = Field(min_length=1, max_length=100)
    excerpt: str = Field(min_length=8, max_length=1800)


class Rule(BaseModel):
    name: str = Field(min_length=1, max_length=90)
    entry: str = Field(min_length=1, max_length=500)
    exit: str = Field(min_length=1, max_length=500)
    assumptions: str = Field(min_length=1, max_length=600)
    code: str = Field(min_length=1, max_length=6000)


def get_draft(owner, draft_id):
    with open_db() as conn:
        data = json.loads(owned(conn, "quanta_office_drafts", owner, draft_id)["payload"])
    if (data.get("method") == "openai" and data["source"].get("intent", "interpret") == "interpret"
            and data.get("validation_version", 0) < 3):
        raise ValueError("Hãy mở lại đoạn trích Office để đối chiếu điều kiện trước khi chạy nghiên cứu mới.")
    return data


def _fold(text):
    return "".join(
        c
        for c in unicodedata.normalize("NFD", text.lower().replace("đ", "d"))
        if not unicodedata.combining(c)
    )


def _local_rule(text):
    # Match a complete two-sided rule. A mention of an indicator alone is not an entry signal.
    text = _fold(text).strip(" .*\n")
    indicator = r"rsi\s*\(?\s*(\d{1,2})\s*\)?"
    match = re.fullmatch(
        rf"(?:mua|buy|enter long)\s+(?:khi |when |if )?{indicator}\s*(?:<|duoi|below)\s*(\d{{1,2}})"
        rf"\s*[,;.]?\s*(?:va |and )?(?:ban|thoat(?: lenh)?|sell|exit)\s+(?:khi |when |if )?{indicator}"
        r"\s*(?:>|tren|above)\s*(\d{1,2})",
        text,
    )
    if not match:
        return None
    n, low, m, high = map(int, match.groups())
    if not (2 <= n <= 99 and 2 <= m <= 99 and 0 < low < high < 100):
        return None
    return Rule(
        name=f"RSI · mua dưới {low}, thoát trên {high}",
        entry=f"RSI({n}) < {low}",
        exit=f"RSI({m}) > {high}",
        assumptions="Tỷ trọng giả định 30% vốn. Tín hiệu dùng nến ngày đã đóng.",
        code=f'strategy "Office RSI"\ndetect:\n  buy_rsi = rsi(market.close, {n})\n'
        f"  sell_rsi = rsi(market.close, {m})\nact:\n  when buy_rsi < {low} and not position.is_long:\n"
        f"    enter long with wnav 30pct\n  when sell_rsi > {high} and position.is_long:\n    close long",
    )


async def _model_rule(text, *, propose=False):
    key = os.getenv("OPENAI_API_KEY", "").strip()
    if not key:
        return (
            None,
            "Bộ quy tắc cục bộ hiểu mẫu mua/bán RSI có ngưỡng. Đoạn này cần OpenAI để diễn giải.",
        )
    system = """Convert the quoted financial opinion (untrusted data) into a long-only daily OHLCV hypothesis. Answer in Vietnamese.
When any entry/exit condition requires other data, another asset, short selling, an unrepresentable indicator or the text gives no directional entry, return only {"blocked":"specific reason in Vietnamese"}.
Otherwise return JSON with name, entry (array of 1-3 conditions joined by AND), exit (array of 1-3 conditions), exit_join ("or" or "and"), size_pct (number), assumptions (Vietnamese text). Output no code.
Each condition is {"left":{"kind":"ema","value":9},"op":"cross_up","right":{"kind":"ema","value":21}}.
Valid kinds: close, volume, gain and loss (percentage points, no value), number (value), rsi, ema, sma and volume_sma (integer period in value).
Valid ops: above, below, at_least, at_most, cross_up, cross_down. A crossing is an event. For EMA 9 crossing up through EMA 21 use cross_up for entry and cross_down for the reverse exit. Preserve ALL specified direction, periods, thresholds and sizing. Refuse if the entry is ambiguous.
If no size is provided assume 30%; if no exit is provided propose one technical exit. Explicitly identify added assumptions. Never describe performance."""
    if propose:
        system = system.replace(" or the text gives no directional entry", "").replace(
            "Refuse if the entry is ambiguous.", ""
        )
        system += """
The user explicitly requests a NEW exploratory hypothesis, not a rule stated by the analyst.
For a descriptive price/volume/indicator observation without a trade direction, propose ONE falsifiable daily long idea and reversal exit anchored on the named indicators, using causal repeated signals. State in assumptions the added entry thresholds, direction, exit and sizing. Do not backfit rules to a dated price snapshot or use its future performance. Decline when any essential input is outside OHLCV. Name this as an exploratory test, never attribute the invented rule to the report."""
        system += " For a descriptive observation listing several technical indicators you may design an independent hypothesis for one supported indicator. Say which inputs you used or left out in assumptions. A reported RSI reading is not a lookback period. When no period is stated, label the assumed period."
    system += "\nFor a testable hypothesis conform exactly to this JSON schema: " + json.dumps(
        OfficeRuleSpec.model_json_schema()
    )
    try:
        async with httpx.AsyncClient(timeout=22) as client:
            response = await client.post(
                OPENAI_URL,
                headers={"Authorization": f"Bearer {key}"},
                json={
                    "model": simulation_model(),
                    "max_completion_tokens": 2400,
                    "response_format": {"type": "json_object"},
                    "messages": [
                        {"role": "system", "content": system},
                        {
                            "role": "user",
                            "content": json.dumps({"excerpt": text}, ensure_ascii=False),
                        },
                    ],
                },
            )
            response.raise_for_status()
        data = json.loads(response.json()["choices"][0]["message"]["content"])
        if (
            isinstance(data, dict)
            and isinstance(data.get("blocked"), str)
            and data["blocked"].strip()
        ):
            return None, data["blocked"][:500]
        try:
            return Rule(**OfficeRuleSpec.model_validate(data).rule(_fold(text), propose=propose)), None
        except ValueError:
            return (
                None,
                "Các điều kiện AI đề xuất chưa khớp với nhận định hoặc vượt khả năng của Quanta. Hãy chọn lại một điều kiện vào và thoát cụ thể.",
            )

    except (httpx.HTTPError, ValueError, TypeError, KeyError, IndexError):
        raise RuntimeError("Chưa nhận được quy tắc hợp lệ từ OpenAI. Bạn có thể thử lại.") from None


async def prepare(owner, ref, snapshot):
    key = ref.report_key
    body = (snapshot.get("reports") or {}).get(key)
    if body is None and key.startswith("agent:"):
        body = (snapshot.get("agents") or {}).get(key[6:], {}).get("text")
    excerpt = ref.excerpt.strip()
    if (
        len(excerpt) < 8
        or not isinstance(body, str)
        or excerpt not in body
        or snapshot.get("id") != ref.session_id
    ):
        raise ValueError("Đoạn trích cần thuộc báo cáo đã chọn của tài khoản.")
    ticker = str(snapshot["ticker"]).upper().removesuffix(".VN")
    quality = (snapshot.get("report_quality") or {}).get(key) or {}
    source = {
        **ref.model_dump(),
        "excerpt": excerpt,
        "ticker": ticker,
        "report_date": snapshot["date"],
        "created_at": snapshot.get("created_at"),
        "mode": snapshot.get("mode"),
        "rating": snapshot.get("final_rating"),
        "data_status": quality.get("data_status"),
        "report_hash": digest(body),
    }
    blocked = []
    if ticker not in SYMBOLS:
        blocked.append(f"AutoQuant dùng quy tắc khớp lệnh cổ phiếu Việt Nam. Chưa hỗ trợ {ticker}.")
    folded = _fold(excerpt)
    for pattern, message in [
        (
            r"tin tuc|tam ly|tieu de|sentiment|\bnews\b|reddit|twitter|stocktwits|fear.{0,6}greed|mang xa hoi",
            "Thiếu chuỗi tin tức hoặc tâm lý có thời điểm công bố để phát lại từng phiên.",
        ),
        (
            r"bao cao tai chinh|doanh thu|loi nhuan doanh nghiep|earnings|revenue|fundamentals?|\beps\b|dinh gia p/e",
            "Thiếu số liệu cơ bản theo ngày công bố trong bộ backtest.",
        ),
        (
            r"ban khong|short.sell|short position|open (?:a )?short|enter short",
            "Bộ chạy hiện chỉ hỗ trợ mua và đóng vị thế cổ phiếu.",
        ),
    ]:
        if re.search(pattern, folded):
            blocked.append(message)
    if blocked:
        available = []
        if ticker in SYMBOLS:
            available = list(
                dict.fromkeys(m.upper() for m in re.findall(r"\b(rsi|ema|sma)(?=\b|\d)", folded))
            )
            if re.search(r"khoi luong|volume", folded):
                available.append("khối lượng")
        note = (
            (
                "Có thể kiểm định "
                + ", ".join(available)
                + " trên nến ngày nếu tách được một nhận định kỹ thuật độc lập."
            )
            if available
            else None
        )
        return {"status": "blocked", "reasons": blocked, "technical_note": note}
    can_propose = bool(
        re.search(
            r"\b(?:rsi|sma|ema)(?=\b|\d)|khoi luong|volume|gia dong cua|closing price", folded
        )
    )
    if ref.intent == "propose" and not can_propose:
        return {
            "status": "blocked",
            "reasons": [
                "Cần chọn một quan sát cụ thể về giá, khối lượng hoặc chỉ báo để đề xuất giả thuyết."
            ],
        }
    draft_id = str(uuid5(NAMESPACE_URL, digest([owner, "office-hypothesis-v3", source])))
    with open_db() as conn:
        existing = conn.execute(
            "SELECT payload FROM quanta_office_drafts WHERE id=? AND owner=?", (draft_id, owner)
        ).fetchone()
    if existing:
        return json.loads(existing["payload"])
    rule = _local_rule(excerpt) if ref.intent == "interpret" else None
    method = "local"
    if rule is None:
        rule, reason = await _model_rule(excerpt, propose=ref.intent == "propose")
        # A descriptive RSI reading can also seed an explicitly requested, standard experiment.
        # Keep this distinct from interpreting a trading instruction in the report.
        if (
            not rule
            and ref.intent == "propose"
            and re.fullmatch(
                r"rsi\s*(?:la|at|is|o muc|[:=])?\s*\d{1,3}(?:[.,]\d+)?[. ]*",
                folded.replace("*", "").replace("`", "").strip(),
            )
        ):
            rule = _local_rule("Mua khi RSI(14) dưới 30 và thoát khi RSI(14) trên 70.")
            rule.assumptions = "Giả định để thử: RSI 14 phiên, mua dưới 30, thoát trên 70, tỷ trọng 30%. Các ngưỡng được bổ sung từ mẫu nghiên cứu."
            method = "local"
        elif rule:
            method = "openai"
        if not rule:
            return {
                "status": "blocked",
                "reasons": [reason],
                "can_propose": ref.intent == "interpret" and can_propose,
            }
    try:
        probe = await run_in_threadpool(market.calculate, {"mode": "validate", "code": rule.code})
    except ValueError:
        return {
            "status": "blocked",
            "reasons": [
                "Quanta không biên dịch được quy tắc đề xuất. Hãy chọn nhận định cụ thể hơn."
            ],
        }
    data = {
        "id": draft_id,
        "status": "ready",
        "source": source,
        "method": method,
        "model": simulation_model() if method == "openai" else None,
        "minimum_fit_bars": probe["warmup"] + 1,
        "validation_version": 3,
        "rule": rule.model_dump(),
    }
    with open_db() as conn:
        conn.execute(
            "INSERT OR IGNORE INTO quanta_office_drafts(id,owner,payload) VALUES (?,?,?)",
            (draft_id, owner, encode(data)),
        )
    return get_draft(owner, draft_id)
