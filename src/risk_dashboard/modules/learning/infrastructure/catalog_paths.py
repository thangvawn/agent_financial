"""Learning paths, courses, and contextual explainer triggers."""

from __future__ import annotations

from risk_dashboard.modules.learning.domain.entities import LearningCourse, LearningPath

PATHS: dict[str, LearningPath] = {
    "starter-foundations": LearningPath(
        path_id="starter-foundations",
        title="Starter Foundations",
        persona_segment="starter",
        lesson_ids=["money-basics-101", "cashflow-basics-101", "emergency-fund-101", "investing-basics-101"],
        description="Bắt đầu từ tiền cơ bản, dòng tiền và quỹ dự phòng.",
    ),
    "financial-health-foundations": LearningPath(
        path_id="financial-health-foundations",
        title="Financial Health Foundations",
        persona_segment="household_manager",
        lesson_ids=["cashflow-basics-101", "emergency-fund-101", "tool-financial-health-101", "tool-goals-101"],
        description="Ổn định hệ thống dòng tiền và mục tiêu gia đình.",
    ),
    "guided-investing-foundations": LearningPath(
        path_id="guided-investing-foundations",
        title="Guided Investing Foundations",
        persona_segment="beginner_investor",
        lesson_ids=["investing-basics-101", "risk-basics-101", "drawdown-basics-101", "tool-risk-score-101"],
        description="Học quản trị rủi ro và drawdown trước khi thực hành.",
    ),
    "market-context-fast-track": LearningPath(
        path_id="market-context-fast-track",
        title="Market Context Fast Track",
        persona_segment="advanced_pro",
        lesson_ids=["scenario-thinking-101", "drawdown-basics-101", "tool-risk-score-101"],
        description="Bắt đầu từ kịch bản và phân tích định lượng.",
    ),
    "diaspora-crossborder-foundations": LearningPath(
        path_id="diaspora-crossborder-foundations",
        title="Cross-border Foundations",
        persona_segment="diaspora_vn",
        lesson_ids=["money-basics-101", "fx-basics-101", "tool-goals-101"],
        description="Tập trung vào tỷ giá và mục tiêu đa tiền tệ.",
    ),
}

COURSES: dict[str, LearningCourse] = {
    "financial-basics": LearningCourse(
        course_id="financial-basics",
        title="Financial Basics",
        description="Tiền, dòng tiền, quỹ dự phòng và nền tảng tài chính cá nhân.",
        tier="financial_basics",
        lesson_ids=["money-basics-101", "cashflow-basics-101", "emergency-fund-101", "fx-basics-101"],
    ),
    "basic-investing-literacy": LearningCourse(
        course_id="basic-investing-literacy",
        title="Basic Investing Literacy",
        description="Rủi ro, drawdown, lãi kép và tư duy kịch bản.",
        tier="basic_investing_literacy",
        lesson_ids=["investing-basics-101", "risk-basics-101", "drawdown-basics-101", "compounding-basics-101", "scenario-thinking-101"],
    ),
    "product-tool-literacy": LearningCourse(
        course_id="product-tool-literacy",
        title="Product & Tool Literacy",
        description="Cách đọc Financial Health, Goals và Risk Score.",
        tier="product_tool_literacy",
        lesson_ids=["tool-financial-health-101", "tool-goals-101", "tool-risk-score-101"],
    ),
}

CONTEXT_TRIGGER_TO_LESSON: dict[str, str] = {
    "drawdown": "drawdown-basics-101",
    "compound_interest": "compounding-basics-101",
    "risk_score_low": "risk-basics-101",
    "goal_off_track": "tool-goals-101",
    "financial_health_low": "emergency-fund-101",
}
