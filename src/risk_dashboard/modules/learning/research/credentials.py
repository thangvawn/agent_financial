"""Private Research Hub credentials. Public API exposes presence, never stored key material."""

import base64
import binascii
import json
import os
import stat
import tempfile
from pathlib import Path
from typing import Literal

from cryptography.exceptions import InvalidTag
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from fastapi import HTTPException

from risk_dashboard.platform.database import open_db

Provider = Literal["openai", "gemini", "anthropic"]
Route = Literal["local", "openai", "gemini", "anthropic"]
LABELS = {"openai": "OpenAI", "gemini": "Google Gemini", "anthropic": "Anthropic"}


class KeyUnavailable(ValueError):
    pass


def master_path():
    return Path(
        os.getenv("RESEARCH_KEYS_MASTER_FILE") or "~/.config/northstar/research-master.key"
    ).expanduser()


def initialize_master():
    path = master_path()
    path.parent.mkdir(mode=0o700, parents=True, exist_ok=True)
    # Never replace existing key material: doing so would invalidate every saved credential.
    fd, staged = tempfile.mkstemp(dir=path.parent, prefix=".research-master-")
    try:
        with os.fdopen(fd, "wb") as f:
            f.write(base64.urlsafe_b64encode(AESGCM.generate_key(bit_length=256)))
            f.flush()
            os.fsync(f.fileno())
        os.link(staged, path)
    finally:
        Path(staged).unlink(missing_ok=True)
    return path


def cipher():
    try:
        fd = os.open(master_path(), os.O_RDONLY | getattr(os, "O_NOFOLLOW", 0))
        with os.fdopen(fd, "rb") as f:
            mode = os.fstat(f.fileno()).st_mode
            if not stat.S_ISREG(mode) or (os.name == "posix" and mode & 0o077):
                raise ValueError
            key = base64.b64decode(f.read(65).strip(), altchars=b"-_", validate=True)
        if len(key) != 32:
            raise ValueError
        return AESGCM(key)
    except (OSError, ValueError, binascii.Error):
        raise KeyUnavailable(
            "Kho khóa cá nhân chưa sẵn sàng. Vui lòng liên hệ quản trị viên."
        ) from None


def binding(owner, provider):
    return json.dumps(["northstar-research-v1", owner, provider], separators=(",", ":")).encode()


def active_provider(owner, db=None):
    if db is None:
        with open_db() as conn:
            return active_provider(owner, conn)
    row = db.execute("SELECT provider FROM account_ai_routes WHERE owner=?", (owner,)).fetchone()
    return row[0] if row else "local"


def activate(owner, provider):
    with open_db() as db:
        db.execute("BEGIN IMMEDIATE")
        if provider == "local":
            db.execute("DELETE FROM account_ai_routes WHERE owner=?", (owner,))
        else:
            require_key(owner, provider)
            db.execute(
                """INSERT INTO account_ai_routes(owner,provider) VALUES(?,?)
                          ON CONFLICT(owner) DO UPDATE SET provider=excluded.provider""",
                (owner, provider),
            )


def execution_key(owner, provider):
    from risk_dashboard.platform.ai_runtime.local_gateway import local_token

    if provider == "local":
        return local_token()
    if provider != active_provider(owner):
        raise KeyUnavailable("Dịch vụ đã tắt. Hãy thử lại tác vụ bằng cấu hình hiện tại.")
    return resolve(owner, provider)


def status(owner):
    with open_db() as db:
        stored = {
            r[0]
            for r in db.execute(
                "SELECT provider FROM research_provider_keys WHERE owner=?", (owner,)
            )
        }
        active = active_provider(owner, db)
    return [
        {"id": p, "label": label, "configured": p in stored, "active": p == active}
        for p, label in LABELS.items()
    ]


def save(owner, provider, material):
    if (
        provider not in LABELS
        or not 16 <= len(material) <= 1024
        or any(c < 33 or c > 126 for c in material)
    ):
        raise HTTPException(422, "Khóa không hợp lệ. Kiểm tra lại giá trị đã nhập.")
    nonce = os.urandom(12)
    try:
        sealed = nonce + cipher().encrypt(nonce, material, binding(owner, provider))
    except KeyUnavailable as exc:
        raise HTTPException(503, str(exc)) from None
    with open_db() as db:
        db.execute(
            """INSERT INTO research_provider_keys(owner,provider,sealed_key) VALUES(?,?,?)
            ON CONFLICT(owner,provider) DO UPDATE SET sealed_key=excluded.sealed_key""",
            (owner, provider, sealed),
        )


def remove(owner, provider):
    with open_db() as db:
        db.execute(
            "DELETE FROM research_provider_keys WHERE owner=? AND provider=?", (owner, provider)
        )


def resolve(owner, provider):
    if provider not in LABELS:
        raise KeyUnavailable("Tác vụ cần được gửi lại bằng khóa cá nhân.")
    with open_db() as db:
        row = db.execute(
            "SELECT sealed_key FROM research_provider_keys WHERE owner=? AND provider=?",
            (owner, provider),
        ).fetchone()
    if row is None:
        raise KeyUnavailable(f"Hãy thêm khóa {LABELS[provider]} trong mục Khóa API cá nhân.")
    sealed = row[0]
    try:
        return cipher().decrypt(sealed[:12], sealed[12:], binding(owner, provider)).decode("ascii")
    except (InvalidTag, UnicodeDecodeError):
        raise KeyUnavailable(
            "Không mở được khóa cá nhân. Hãy thay khóa hoặc liên hệ quản trị viên."
        ) from None


def require_key(owner, provider):
    try:
        resolve(owner, provider)
    except KeyUnavailable as exc:
        raise HTTPException(409, str(exc)) from None


if __name__ == "__main__":
    import argparse

    from dotenv import load_dotenv

    load_dotenv()
    parser = argparse.ArgumentParser(description="Khởi tạo khóa mã hóa cho Research Hub.")
    parser.add_argument("command", choices=["init"])
    parser.parse_args()
    try:
        print("Đã khởi tạo kho khóa tại", initialize_master())
    except FileExistsError:
        cipher()
        print("Kho khóa đã được cấu hình.")
