"""Match the entry and exit of an interpreted Office rule to the source text."""

import re

_ACTION = re.compile(r"\b(mua|vao lenh|buy|enter long|entry|thoat(?: lenh)?|ban|sell|exit|close long)\b")
_ENTRY = {"mua", "vao lenh", "buy", "enter long", "entry"}
_NUMBER = r"\d+(?:[.,]\d+)?"
_TERM = rf"(?:\b(?:ema|sma|rsi)\s*\(?\s*\d{{1,3}}\s*\)?(?:\s+phien)?|gia dong cua|closing price|close price|close|khoi luong|volume|gain|loss|lai vi the|lo vi the|{_NUMBER}\s*%?)"
_OPERATORS = {
    "cross_up": r"cat (?:len|vuot len)|cross(?:es|ed|ing)? (?:up(?: through)?|above|over)|crossover",
    "cross_down": r"cat (?:xuong|xuyen xuong)|cross(?:es|ed|ing)? (?:down(?: through)?|below|under)|crossunder",
    "at_least": r">=|≥|it nhat|at least",
    "at_most": r"<=|≤|khong qua|at most",
    "above": r">|cao hon|lon hon|tren|vuot|above|greater than",
    "below": r"<|thap hon|nho hon|duoi|below|less than",
}
_OP = "|".join(f"(?P<{name}>{pattern})" for name, pattern in _OPERATORS.items())
_COMPARISON = re.compile(rf"(?P<left>{_TERM})\s*(?:is\s+)?(?:{_OP})\s*(?P<right>{_TERM})(?![\w.]*\d)")
_REVERSE = re.compile(r"(?:cat\s+)?nguoc lai|reverse cross(?:over)?|opposite cross")
_SIZE = re.compile(rf"(?:ty trong|quy mo vi the|position size|allocation)\s*(?:la|of|=|:)?\s*({_NUMBER})\s*%|({_NUMBER})\s*%\s*(?:von|nav|of (?:capital|equity))")
_PLAIN = {"gia dong cua": "close", "closing price": "close", "close price": "close",
          "khoi luong": "volume", "lai vi the": "gain", "lo vi the": "loss"}


def _operand(term):
    term = term.strip()
    indicator = re.match(r"(ema|sma|rsi)\s*\(?\s*(\d+)", term)
    if indicator:
        return indicator[1], int(indicator[2])
    if term[0].isdigit():
        return "number", float(term.rstrip(" %").replace(",", "."))
    return _PLAIN.get(term, term), None


def _clause_conditions(text):
    matches = list(_COMPARISON.finditer(text))
    return [(_operand(m["left"]), next(op for op in _OPERATORS if m[op]), _operand(m["right"])) for m in matches]


def check_source_conditions(excerpt, entry, exit_conditions, exit_join, size_pct):
    text = excerpt.replace("**", "").replace("`", "")
    for match in _SIZE.finditer(text):
        if float((match[1] or match[2]).replace(",", ".")) != size_pct:
            raise ValueError("Tỷ trọng khác nhận định.")
    text = _SIZE.sub(" ", text)
    if re.search(r"\b(?:khong (?:nen |duoc )?(?:mua|ban|thoat)|do not (?:buy|sell)|never (?:buy|sell)|unless|tru khi)\b", text):
        raise ValueError("Chưa thể diễn giải điều kiện phủ định trong nhận định.")
    actions = list(_ACTION.finditer(text))
    parts = []
    # A signal before "thoát khi ..." is the entry in e.g. "EMA9 cắt lên EMA21, thoát khi cắt ngược lại".
    prefix = text[:actions[0].start()] if actions else text
    if _clause_conditions(prefix):
        parts.append(("entry", prefix))
    for index, action in enumerate(actions):
        end = actions[index + 1].start() if index + 1 < len(actions) else len(text)
        parts.append(("entry" if action[0] in _ENTRY else "exit", text[action.end():end]))
    found = {"entry": [], "exit": []}
    for side, clause in parts:
        expected = _clause_conditions(clause)
        if side == "exit" and _REVERSE.search(clause):
            crosses = [c for c in found["entry"] if c[1] in ("cross_up", "cross_down")]
            if len(crosses) != 1:
                raise ValueError("Không xác định được giao cắt ngược.")
            left, op, right = crosses[0]
            expected.append((left, "cross_down" if op == "cross_up" else "cross_up", right))
        if not expected:
            raise ValueError("Chưa đối chiếu được điều kiện vào hoặc thoát với đoạn trích.")
        if len(expected) > 1:
            has_or = bool(re.search(r"\b(?:hoac|or)\b", clause))
            if has_or != (side == "exit" and exit_join == "or"):
                raise ValueError("Cách kết hợp điều kiện khác nhận định.")
        found[side].extend(expected)
    if not found["entry"]:
        raise ValueError("Chưa xác định được điều kiện vào từ nhận định.")
    for side, conditions in (("entry", entry), ("exit", exit_conditions)):
        actual = [((c.left.kind, c.left.value), c.op, (c.right.kind, c.right.value)) for c in conditions]
        expected = set(found[side])
        generated = set(actual)
        if not expected.issubset(generated):
            raise ValueError("Điều kiện vào hoặc thoát khác chiều, chỉ báo hoặc ngưỡng trong nhận định.")
        # A missing exit can be proposed, and a separate protective exit may
        # use position P&L. Extra price signals change the quoted strategy.
        extras = generated - expected
        if side == "exit" and (not expected or (exit_join == "or" and all(
            left[0] in {"gain", "loss"} for left, _op, _right in extras
        ))):
            continue
        if extras:
            raise ValueError("Điều kiện vào hoặc thoát khác chiều, chỉ báo hoặc ngưỡng trong nhận định.")
