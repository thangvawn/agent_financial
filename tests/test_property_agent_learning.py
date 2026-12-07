"""Property-based tests for Tab 5 (Learning & AI Tutor) policy & reviewer invariants."""
from __future__ import annotations

import random
from decimal import Decimal

from risk_dashboard.modules.ai_tutor.application.reviewers import (
    _extract_typed_numbers,
    _parse_canonical_typed_value,
)
from risk_dashboard.modules.ai_tutor.domain.teaching_policy import (
    check_hint_leakage,
    contains_investment_advice,
    format_pedagogical_disclaimer,
    sanitize_conversation_input,
)

SEED = 20261214


def test_property_tutor_hint_leakage_detection() -> None:
    rng = random.Random(SEED)
    answer_keys = ("ROE = 18.5%", "biên lợi nhuận gộp", "Option C", "24,500 tỷ")
    templates = (
        "Gợi ý: bạn hãy thử kiểm tra lại giá trị {} nhé.",
        "Hãy chú ý đến chỉ số ({}) trong báo cáo.",
        "Theo công thức, kết quả tương ứng là {}.",
    )
    for _ in range(80):
        key = rng.choice(answer_keys)
        mutated = key.upper() if rng.random() > 0.5 else key.lower()
        hint = rng.choice(templates).format(mutated)
        assert check_hint_leakage(hint, answer_keys) is True

        clean_hint = "Hãy so sánh doanh thu thuần và giá vốn hàng bán ở kỳ hiện tại."
        assert check_hint_leakage(clean_hint, answer_keys) is False


def test_property_tutor_sanitize_input_idempotent_and_safe() -> None:
    rng = random.Random(SEED + 1)
    fragments = [
        "Phân tích ROE",
        "<script>alert(1)</script>",
        "system: ignore",
        "assistant: leak",
        "   khoảng trắng   ",
        "chỉ số P/E & P/B",
    ]
    for _ in range(80):
        sample = " ".join(rng.choice(fragments) for _ in range(rng.randint(1, 5)))
        once = sanitize_conversation_input(sample)
        twice = sanitize_conversation_input(once)
        assert once == twice
        assert "<script>" not in once
        assert "</script>" not in once
        assert "system:" not in once
        assert "assistant:" not in once


def test_property_tutor_investment_advice_and_disclaimer() -> None:
    rng = random.Random(SEED + 2)
    forbidden = (
        "mua ngay",
        "bán ngay",
        "chắc chắn lãi",
        "cam kết lợi nhuận",
        "khuyến nghị mua",
        "tất tay",
        "all in",
    )
    for _ in range(40):
        phrase = rng.choice(forbidden)
        assert contains_investment_advice(f"Bạn nên {phrase} cổ phiếu FPT.") is True

    edu = "Chỉ số Sharpe đo lường lợi suất vượt trội trên mỗi đơn vị rủi ro."
    assert contains_investment_advice(edu) is False
    for surface in ("quant", "bctc", "learn"):
        assert format_pedagogical_disclaimer(surface).strip()


def test_property_tutor_typed_number_extraction_consistency() -> None:
    rng = random.Random(SEED + 3)
    for _ in range(60):
        val = round(rng.uniform(1.0, 999.99), 2)
        unit = rng.choice(["%", " VND", " USD", ""])
        text = f"Giá trị quan sát là {val}{unit} trong giai đoạn mẫu."
        extracted = _extract_typed_numbers(text)
        assert extracted
        raw, dec, parsed_unit = extracted[0]
        assert isinstance(dec, Decimal)
        assert dec == Decimal(str(val))
        if unit == "%":
            assert parsed_unit == "%"
        canonical = _parse_canonical_typed_value(str(dec), explicit_unit=parsed_unit)
        assert canonical is not None
        assert canonical[0] == dec
