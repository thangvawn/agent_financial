import hashlib
import json
import os
from pathlib import Path

from risk_dashboard.platform.ai_runtime.local_gateway import model_name

MAX_BYTES = 16 * 1024 * 1024
JOB_SECONDS = 900
LANGUAGES = {"vi": "tiếng Việt", "en": "English", "fr": "français"}
ACTIVE = {
    "fetching",
    "preparing",
    "translating",
    "validating",
    "repairing",
    "building",
    "reviewing",
}
DEFAULT_TERMS = {
    "duality": "đối ngẫu",
    "linear subspace": "không gian con tuyến tính",
    "orthogonal complement": "phần bù trực giao",
    "Value at Risk": "Giá trị chịu rủi ro",
    "Expected Shortfall": "Tổn thất kỳ vọng vượt ngưỡng",
    "Systematic Risk": "Rủi ro hệ thống",
    "Idiosyncratic Risk": "Rủi ro đặc thù",
    "Asset Pricing": "Định giá tài sản",
    "Portfolio Optimization": "Tối ưu hóa danh mục đầu tư",
    "Stochastic Volatility": "Biến động ngẫu nhiên",
    "Maximum Drawdown": "Mức sụt giảm tối đa",
    "Risk-adjusted Return": "Lợi nhuận điều chỉnh theo rủi ro",
}


def configuration(language: str, provider: str = "local") -> str:
    terms = DEFAULT_TERMS if language == "vi" else {}
    custom = os.getenv("RESEARCH_GLOSSARY")
    if custom:
        overrides = json.loads(Path(custom).read_text(encoding="utf-8")).get(language, {})
        if not isinstance(overrides, dict) or not all(
            isinstance(v, str) for v in overrides.values()
        ):
            raise ValueError("Glossary không hợp lệ.")
        terms = {**terms, **overrides}
    if any(len(s) > 200 or any(c in s for c in "|\n\r") for pair in terms.items() for s in pair):
        raise ValueError("Glossary chứa thuật ngữ không hợp lệ.")
    return json.dumps(
        {
            "version": "1.0.10",
            "prompt": 3,
            "provider": provider,
            "model": model_name(provider),
            "terms": terms,
        },
        sort_keys=True,
        ensure_ascii=False,
    )


def fingerprint(original: bytes, tex: bytes | None = None) -> str:
    return hashlib.sha256(
        hashlib.sha256(original).digest() + hashlib.sha256(tex or b"").digest()
    ).hexdigest()
