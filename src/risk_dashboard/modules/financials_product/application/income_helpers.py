from __future__ import annotations

from typing import Any


def _calculated_ratio(numerator: Any, denominator: Any, formula_id: str, expression: str) -> dict[str, Any]:
    if numerator is None or denominator in (None, 0):
        return {
            "value": None,
            "formula_id": formula_id,
            "expression": expression,
            "calculation_status": "insufficient_data",
            "message": "Không đủ dữ liệu để tính biên lợi nhuận.",
            "inputs": {"numerator": numerator, "denominator": denominator},
        }
    return {
        "value": float(numerator) / float(denominator),
        "formula_id": formula_id,
        "expression": expression,
        "calculation_status": "ok",
        "inputs": {"numerator": numerator, "denominator": denominator},
    }


def _income_formulas() -> list[dict[str, Any]]:
    from risk_dashboard.modules.financials_product.domain.formula_registry import list_approved_formulas

    return [
        {
            "id": f.formula_id,
            "name": f.display_name,
            "expression": f.expression,
            "inputs": list(f.inputs),
            "unit": f.unit,
            "version": f.version,
        }
        for f in list_approved_formulas()
    ]


def _formula_by_id(formula_id: str | None) -> dict[str, Any] | None:
    if not formula_id:
        return None
    return next((item for item in _income_formulas() if item["id"] == formula_id), None)


def _line_item_explanations() -> dict[str, dict[str, Any]]:
    return {
        "revenue": {
            "definition": "Doanh thu thuần là khoản doanh thu còn lại sau khi trừ các khoản giảm trừ doanh thu.",
            "formula": None,
            "interpretation": "Đây là điểm bắt đầu để phân tích khả năng tạo doanh thu của doanh nghiệp.",
            "common_mistake": "Không nên chỉ nhìn doanh thu tăng mà bỏ qua biên lợi nhuận và dòng tiền.",
        },
        "cogs": {
            "definition": "Giá vốn hàng bán là chi phí trực tiếp liên quan đến hàng hóa hoặc dịch vụ đã bán.",
            "formula": None,
            "interpretation": "Nếu giá vốn tăng nhanh hơn doanh thu, biên lợi nhuận gộp có thể bị thu hẹp.",
            "common_mistake": "Nhầm giá vốn với toàn bộ chi phí hoạt động.",
        },
        "gross_profit": {
            "definition": "Lợi nhuận gộp cho biết doanh nghiệp còn lại bao nhiêu sau khi trừ chi phí trực tiếp.",
            "formula": "gross_profit = revenue - cogs",
            "interpretation": "Khoản này giúp phân tích sức mạnh giá bán, cơ cấu sản phẩm và chi phí đầu vào.",
            "common_mistake": "Xem lợi nhuận gộp là lợi nhuận cuối cùng.",
        },
        "net_profit": {
            "definition": "Lợi nhuận sau thuế là lợi nhuận cuối cùng sau khi trừ tất cả chi phí và thuế.",
            "formula": "net_profit = profit_before_tax - tax_expense",
            "interpretation": "Cần so sánh thêm với dòng tiền từ hoạt động kinh doanh để đánh giá chất lượng lợi nhuận.",
            "common_mistake": "Chỉ nhìn LNST để kết luận doanh nghiệp tốt hoặc xấu.",
        },
    }


def _learning_questions(*, student_level: str = "beginner", line_item_key: str | None = None) -> list[dict[str, str]]:
    base = [
        "Doanh thu tăng nhưng biên lợi nhuận gộp giảm nói lên điều gì?",
        "Vì sao LNST có thể tăng nhanh hơn doanh thu?",
        "Chi phí nào ảnh hưởng nhiều nhất đến lợi nhuận kỳ này?",
        "Chỉ nhìn LNST có đủ để kết luận doanh nghiệp tốt không?",
        "Doanh nghiệp đang tăng trưởng nhờ doanh thu hay nhờ kiểm soát chi phí?",
    ]
    if student_level == "advanced":
        base.extend([
            "Biên hoạt động thay đổi có đến từ đòn bẩy vận hành hay yếu tố một lần?",
            "Nếu giá vốn tăng nhanh hơn doanh thu, cần kiểm tra thêm dữ liệu nào?",
        ])
    if line_item_key:
        base.insert(0, f"Khoản mục {line_item_key} ảnh hưởng đến luồng Doanh thu → LNST như thế nào?")
    return [{"id": f"q{i + 1}", "question": q, "student_level": student_level} for i, q in enumerate(base)]


def _income_learning_flow() -> list[dict[str, Any]]:
    steps = [
        "Quan sát doanh thu",
        "Kiểm tra giá vốn hàng bán",
        "Tính và phân tích lợi nhuận gộp",
        "Kiểm tra chi phí bán hàng, chi phí quản lý và chi phí tài chính",
        "Tính lợi nhuận hoạt động, lợi nhuận trước thuế và lợi nhuận sau thuế",
        "Tính các chỉ số biên lợi nhuận",
        "So sánh YoY, QoQ hoặc theo nhiều kỳ",
        "Sinh viên viết nhận định và kết luận",
    ]
    return [{"order": i + 1, "label": step} for i, step in enumerate(steps)]


def _education_disclaimer() -> str:
    return "Dữ liệu và insight chỉ phục vụ học tập phân tích BCTC, không phải khuyến nghị mua, bán hoặc nắm giữ."


def _previous_period(periods: list[dict[str, Any]], current: dict[str, Any]) -> dict[str, Any] | None:
    try:
        index = periods.index(current)
    except ValueError:
        return None
    return periods[index - 1] if index > 0 else None


def _same_period_last_year(periods: list[dict[str, Any]], current: dict[str, Any]) -> dict[str, Any] | None:
    year = current.get("year")
    if not year:
        return None
    quarter = current.get("quarter")
    return next((item for item in periods if item.get("year") == year - 1 and item.get("quarter") == quarter), None)


def _line_value(period: dict[str, Any] | None, key: str) -> Any:
    if not period:
        return None
    raw = period.get(key)
    return raw.get("value") if isinstance(raw, dict) else raw


def _growth_ratio(current: Any, previous: Any) -> float | None:
    if current is None or previous in (None, 0):
        return None
    return (float(current) - float(previous)) / abs(float(previous))


def _growth_status(value: float | None) -> str:
    if value is None:
        return "insufficient_data"
    if value > 0:
        return "positive"
    if value < 0:
        return "warning"
    return "neutral"


def _line_learning_comment(key: str, value: Any, *, yoy: float | None) -> str:
    if value is None:
        return "Thiếu dữ liệu, chưa đủ cơ sở tính toán."
    if key in {"gross_margin", "operating_margin", "net_margin"}:
        return "Đọc cùng doanh thu và cơ cấu chi phí để hiểu chất lượng lợi nhuận."
    if yoy is None:
        return "Chưa có kỳ cùng kỳ để so sánh YoY."
    if yoy > 0:
        return "Tăng so với cùng kỳ; cần kiểm tra động lực tăng đến từ doanh thu hay kiểm soát chi phí."
    if yoy < 0:
        return "Giảm so với cùng kỳ; cần kiểm tra nguyên nhân từ doanh thu, giá vốn hoặc chi phí."
    return "Không đổi đáng kể so với cùng kỳ."


def _number_or_none(value: Any) -> float | None:
    if value is None:
        return None
    try:
        return float(value)
    except (TypeError, ValueError):
        return None


def _generic_statement_rows(periods: list[dict[str, Any]], definitions: list[tuple[str, str]]) -> list[dict[str, Any]]:
    """Expose raw statement lines in one consistent shape for statement tables."""
    rows: list[dict[str, Any]] = []
    for key, label in definitions:
        values = [{"period": item.get("period"), "value": _line_value(item, key)} for item in periods]
        numeric = [row["value"] for row in values if row["value"] is not None]
        rows.append({"line_item_key": key, "line_item_name": label, "values": values, "latest": numeric[-1] if numeric else None, "source": "reported"})
    return rows

