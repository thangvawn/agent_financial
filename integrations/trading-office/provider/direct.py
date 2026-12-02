"""Direct API providers supported by the trading graph and its model picker."""
from dataclasses import dataclass
import os


@dataclass(frozen=True)
class DirectProvider:
    label: str
    key_env: str
    base_url: str
    config_env: str = ""

    @property
    def configured(self):
        return bool(os.getenv(self.key_env, "").strip())


PROVIDERS = {
    "openai": DirectProvider("OpenAI", "OPENAI_API_KEY", "https://api.openai.com/v1"),
    "google": DirectProvider("Google Gemini", "GOOGLE_API_KEY", "https://generativelanguage.googleapis.com"),
    "anthropic": DirectProvider("Anthropic Claude", "ANTHROPIC_API_KEY", "https://api.anthropic.com", "OFFICE_ANTHROPIC_API_KEY"),
    "deepseek": DirectProvider("DeepSeek", "DEEPSEEK_API_KEY", "https://api.deepseek.com"),
}
PROVIDER = "openai"
BASE_URL = PROVIDERS[PROVIDER].base_url
OPENAI_BASE_MODELS = ("gpt-6-luna", "gpt-6-sol", "gpt-6-astra")


def allowed_openai_model(model_id: str) -> bool:
    if "healthcare" in model_id.split("-"):
        return False
    return model_id in OPENAI_BASE_MODELS or model_id == "gpt-6.2" or model_id.startswith("gpt-6.2-")


def first_allowed(*candidates: str | None) -> str:
    return next((name for name in candidates if name and allowed_openai_model(name)), OPENAI_BASE_MODELS[0])


DEFAULT_QUICK_MODEL = first_allowed(os.getenv("OFFICE_QUICK_MODEL"), os.getenv("OPENAI_MODEL"))
DEFAULT_DEEP_MODEL = first_allowed(os.getenv("OFFICE_DEEP_MODEL"), DEFAULT_QUICK_MODEL)
