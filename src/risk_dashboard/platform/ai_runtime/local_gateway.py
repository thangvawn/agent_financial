"""Server-side OpenAI-compatible loopback gateway. Never borrow cloud or login credentials."""

import os
import re
import stat
from pathlib import Path
from urllib.parse import urlsplit

import httpx

DEFAULT_MODEL = "gpt-6-luna"


def local_url() -> str:
    value = os.getenv("NORTHSTAR_LOCAL_AI_URL", "http://127.0.0.1:11500/v1").rstrip("/")
    p = urlsplit(value)
    if (
        p.scheme not in {"http", "https"}
        or p.hostname not in {"127.0.0.1", "::1", "localhost", "host.docker.internal"}
        or p.path != "/v1"
        or p.username
        or p.password
        or p.query
        or p.fragment
    ):
        raise ValueError("Gateway phải là địa chỉ local có đường dẫn /v1.")
    return value


def local_token() -> str:
    value = os.getenv("NORTHSTAR_LOCAL_AI_TOKEN", "").strip()
    if value:
        return value
    path = Path(
        os.getenv("NORTHSTAR_LOCAL_AI_TOKEN_FILE") or "~/.config/northstar/local-gateway.token"
    ).expanduser()
    try:
        with os.fdopen(os.open(path, os.O_RDONLY | getattr(os, "O_NOFOLLOW", 0)), "rb") as f:
            mode = os.fstat(f.fileno()).st_mode
            if not stat.S_ISREG(mode) or (os.name == "posix" and mode & 0o077):
                raise ValueError("Tệp xác thực gateway cần quyền 0600.")
            data = f.read(4097)
            if len(data) > 4096:
                raise ValueError("Tệp xác thực gateway không hợp lệ.")
            return data.decode("ascii").strip()
    except FileNotFoundError:
        return ""  # Some local servers accept requests without a token.


def bearer(key: str) -> dict:
    return {"Authorization": f"Bearer {key}"} if key else {}


def model_name(provider):
    settings = {
        "local": ("NORTHSTAR_LOCAL_AI_MODEL", DEFAULT_MODEL),
        "openai": ("RESEARCH_MODEL", "gpt-4o-mini"),
        "gemini": ("RESEARCH_GEMINI_MODEL", "gemini-3.5-flash"),
        "anthropic": ("RESEARCH_ANTHROPIC_MODEL", "claude-haiku-4-5"),
    }
    env, default = settings[provider]
    model = os.getenv(env) or default
    if not re.fullmatch(r"[A-Za-z0-9][A-Za-z0-9._-]{0,127}", model):
        raise ValueError("Tên model không hợp lệ.")
    return model


async def local_models():
    async with httpx.AsyncClient(trust_env=False, timeout=10) as client:
        resp = await client.get(local_url() + "/models", headers=bearer(local_token()))
        resp.raise_for_status()
    ids = [
        item["id"]
        for item in resp.json()["data"]
        if isinstance(item, dict)
        and re.fullmatch(r"[A-Za-z0-9][A-Za-z0-9._-]{0,127}", str(item.get("id", "")))
    ]
    default = model_name("local")
    return sorted(set(ids), key=lambda m: (m != default, m))
