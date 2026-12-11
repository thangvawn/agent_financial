"""Render the human preview and executable Quanta expressions from the same model output."""

import re
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, model_validator

from .office_rule_evidence import check_source_conditions


class Operand(BaseModel):
    model_config = ConfigDict(extra="forbid")
    kind: Literal["close", "volume", "rsi", "ema", "sma", "volume_sma", "number", "gain", "loss"]
    value: float | None = Field(default=None, ge=0, le=1e12, allow_inf_nan=False)

    @model_validator(mode="after")
    def check_argument(self):
        if self.kind in {"rsi", "ema", "sma", "volume_sma"}:
            if self.value is None or not self.value.is_integer() or not 2 <= self.value <= 200:
                raise ValueError("Chu kỳ chỉ báo phải từ 2 đến 200 phiên.")
        elif (self.kind == "number") != (self.value is not None):
            raise ValueError("Tham số không phù hợp với loại tín hiệu.")
        return self

    def render(self, display=False):
        plain = {
            "close": ("market.close", "Giá đóng cửa"),
            "volume": ("market.volume", "Khối lượng"),
            "gain": ("gain", "Lãi vị thế (%)"),
            "loss": ("loss", "Lỗ vị thế (%)"),
        }
        if self.kind in plain:
            return plain[self.kind][int(display)]
        value = format(self.value, ".12g")
        if self.kind == "number":
            return value
        metric = "volume" if self.kind == "volume_sma" else "close"
        func = "sma" if self.kind == "volume_sma" else self.kind
        if display:
            return f"{func.upper()}({value})" + (" khối lượng" if metric == "volume" else "")
        return f"{func}(market.{metric}, {value})"


OPS = {
    "above": (">", "trên"),
    "below": ("<", "dưới"),
    "at_least": (">=", "từ"),
    "at_most": ("<=", "không quá"),
    "cross_up": ("crossover", "cắt lên"),
    "cross_down": ("crossunder", "cắt xuống"),
}


class Condition(BaseModel):
    model_config = ConfigDict(extra="forbid")
    left: Operand
    op: Literal["above", "below", "at_least", "at_most", "cross_up", "cross_down"]
    right: Operand

    @model_validator(mode="after")
    def meaningful(self):
        if self.left.kind == "number" or self.left == self.right:
            raise ValueError("Điều kiện cần một tín hiệu thay đổi.")
        return self

    def render(self, display=False):
        return " ".join(
            [self.left.render(display), OPS[self.op][int(display)], self.right.render(display)]
        )


class OfficeRuleSpec(BaseModel):
    model_config = ConfigDict(extra="forbid")
    name: str = Field(min_length=1, max_length=80)
    entry: list[Condition] = Field(min_length=1, max_length=3)
    exit: list[Condition] = Field(min_length=1, max_length=3)
    exit_join: Literal["and", "or"]
    size_pct: float = Field(gt=0, le=100, allow_inf_nan=False)
    assumptions: str = Field(min_length=1, max_length=450)

    def rule(self, folded_excerpt, *, propose=False):
        if not propose:
            check_source_conditions(folded_excerpt, self.entry, self.exit, self.exit_join, self.size_pct)
        all_ops = {c.op for c in self.entry + self.exit}
        for pattern, op in [
            (r"cat len|cross(?:es|ed)? (?:up|above)|bullish cross", "cross_up"),
            (r"cat xuong|cross(?:es|ed)? (?:down|below)|bearish cross", "cross_down"),
        ]:
            if re.search(pattern, folded_excerpt) and op not in all_ops:
                raise ValueError("Mất điều kiện giao cắt trong nhận định.")
        if (
            "nguoc lai" in folded_excerpt
            and all_ops & {"cross_up", "cross_down"}
            and not {"cross_up", "cross_down"} <= all_ops
        ):
            raise ValueError("Thiếu giao cắt ngược khi thoát.")
        operands = [v for c in self.entry + self.exit for v in (c.left, c.right)]
        for kind, period in re.findall(r"\b(ema|rsi|sma)\s*\(?\s*(\d{1,3})\b(?![.,]\d)", folded_excerpt):
            if not any(v.kind == kind and v.value == int(period) for v in operands):
                raise ValueError("Chu kỳ chỉ báo khác đoạn trích.")

        def join(items, conjunction, display):
            sep = {"and": " và ", "or": " hoặc "}[conjunction] if display else f" {conjunction} "
            return sep.join(c.render(display) if display else "(" + c.render() + ")" for c in items)

        size = format(self.size_pct, ".10g")
        if any(v.kind in {"gain", "loss"} for c in self.entry for v in (c.left, c.right)):
            raise ValueError("Điều kiện vào không thể phụ thuộc lãi lỗ của vị thế chưa mở.")
        code = (
            f'strategy "Office hypothesis"\nact:\n'
            f"  when ({join(self.entry, 'and', False)}) and not position.is_long:\n    enter long with wnav {size}pct\n"
            f"  when ({join(self.exit, self.exit_join, False)}) and position.is_long:\n    close long"
        )
        return dict(
            name=self.name,
            entry=join(self.entry, "and", True),
            exit=join(self.exit, self.exit_join, True),
            assumptions=f"Tỷ trọng {size}% vốn. {self.assumptions}",
            code=code,
        )
