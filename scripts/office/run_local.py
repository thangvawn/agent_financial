"""Serve the bundled Trading Office on a private socket during native development."""
import fcntl
import os
from pathlib import Path

import uvicorn
from dotenv import dotenv_values

ROOT = Path(__file__).resolve().parents[2]
RUNTIME = ROOT / ".local-dev/trading-office"


def main():
    os.umask(0o077)
    RUNTIME.mkdir(parents=True, exist_ok=True, mode=0o700)
    socket = Path(os.getenv("NORTHSTAR_OFFICE_SOCKET") or RUNTIME / "engine.sock").resolve()
    config = dotenv_values(ROOT / ".env")
    for key in (
        "OPENAI_API_KEY", "OPENAI_MODEL", "OFFICE_QUICK_MODEL", "OFFICE_DEEP_MODEL",
        "DEEPSEEK_API_KEY", "X_BEARER_TOKEN", "TRADINGAGENTS_TWITTER_SOURCE",
        "REDDIT_CLIENT_ID", "REDDIT_CLIENT_SECRET", "OFFICE_ENABLE_REDDIT_RSS",
        "REDDIT_USER_AGENT", "FRED_API_KEY",
    ):
        if config.get(key):
            os.environ.setdefault(key, config[key])
    google = os.getenv("GEMINI_API_KEY") or config.get("GOOGLE_API_KEY") or config.get("GEMINI_API_KEY")
    if google:
        os.environ.setdefault("GOOGLE_API_KEY", google)
    anthropic = os.getenv("OFFICE_ANTHROPIC_API_KEY") or config.get("OFFICE_ANTHROPIC_API_KEY")
    if anthropic:
        os.environ["ANTHROPIC_API_KEY"] = anthropic
    os.environ.setdefault("OFFICE_SESSIONS_DIR", str(RUNTIME / "sessions"))
    os.environ.setdefault("TRADINGAGENTS_OUTPUT_LANGUAGE", "Vietnamese")
    os.environ["PYTHON_DOTENV_DISABLED"] = "1"

    # One SessionManager owns the recordings. Keep its lock for the lifetime
    # of the worker, including when a second terminal runs make dev-office.
    with (RUNTIME / "worker.lock").open("a") as lock:
        try:
            fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        except BlockingIOError:
            raise SystemExit("Trading Office local đã chạy.") from None
        uvicorn.run(
            "service:app", app_dir=str(ROOT / "integrations/trading-office/service"),
            uds=str(socket), access_log=False,
        )


if __name__ == "__main__":
    main()
