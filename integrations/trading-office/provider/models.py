"""Provider-scoped discovery and validation for the Office graph."""
import copy
import os
import re
import threading
import time

import requests

from .direct import PROVIDERS, OPENAI_BASE_MODELS, allowed_openai_model

_GOOGLE_CHAT = re.compile(r"gemini-(?:[\d.]+-)?(?:flash|pro)(?:-[a-z0-9.-]+)?$")
_GOOGLE_SPECIAL = re.compile(r"(?:image|tts|audio|live|robotics|computer-use|customtools|deep-research|embedding)")
_DEEPSEEK_CHAT = re.compile(r"deepseek-(?:chat|reasoner|v\d+(?:\.\d+)?(?:-(?:flash|pro|chat|reasoner))?)$")


def model_ids(provider, key):
    base = PROVIDERS[provider].base_url
    path, params = "/models", {}
    if provider == "google":
        path, params = "/v1beta/models", {"pageSize": 1000}
        headers = {"x-goog-api-key": key}
    elif provider == "anthropic":
        path, params = "/v1/models", {"limit": 1000}
        headers = {"x-api-key": key, "anthropic-version": "2023-06-01"}
    else:
        headers = {"Authorization": "Bearer " + key}

    names, cursors = set(), set()
    while True:
        response = requests.get(base + path, headers=headers, params=params,
                                timeout=(3, 8), allow_redirects=False)
        if response.status_code != 200:
            raise requests.HTTPError(response=response)
        page = response.json()
        if not isinstance(page, dict):
            raise ValueError("Invalid model catalog")
        rows = page["models" if provider == "google" else "data"]
        if not isinstance(rows, list):
            raise ValueError("Invalid model list")
        for row in rows:
            if not isinstance(row, dict):
                continue
            name = row.get("name" if provider == "google" else "id")
            if not isinstance(name, str):
                continue
            if provider == "google":
                name = name.removeprefix("models/")
                if ("generateContent" not in (row.get("supportedGenerationMethods") or [])
                        or not _GOOGLE_CHAT.fullmatch(name) or _GOOGLE_SPECIAL.search(name)):
                    continue
            elif provider == "openai" and not allowed_openai_model(name):
                continue
            elif provider == "anthropic" and not name.startswith("claude-"):
                continue
            elif provider == "deepseek" and not _DEEPSEEK_CHAT.fullmatch(name):
                continue
            names.add(name)

        if provider == "google" and page.get("nextPageToken"):
            param, cursor = "pageToken", page["nextPageToken"]
        elif provider == "anthropic" and page.get("has_more"):
            param, cursor = "after_id", page["last_id"]
        else:
            return sorted(names)
        if not isinstance(cursor, str) or not cursor or cursor in cursors:
            raise ValueError("Invalid pagination cursor")
        cursors.add(cursor)
        params[param] = cursor


class ModelChoices:
    def __init__(self):
        self.cache = {}
        self.locks = {provider: threading.Lock() for provider in PROVIDERS}

    def get(self, provider, *, refresh=False):
        if provider not in PROVIDERS:
            raise ValueError("Nhà cung cấp chưa được hỗ trợ.")
        spec = PROVIDERS[provider]
        result = {"provider": provider, "source": provider, "warning": "", "quick": [], "deep": []}
        key = os.getenv(spec.key_env, "").strip()
        if not key:
            result["warning"] = f"Chưa cấu hình {spec.config_env or spec.key_env} cho {spec.label} trên máy chủ."
            return result

        with self.locks[provider]:
            cached = self.cache.get(provider)
            if cached and not refresh and time.monotonic() - cached[0] < 300:
                return copy.deepcopy(cached[1])
            try:
                names = model_ids(provider, key)
                if not names:
                    result["warning"] = f"{spec.label} chưa trả về model chat phù hợp cho Office."
                else:
                    preferred = [m for m in OPENAI_BASE_MODELS if m in names] if provider == "openai" else []
                    options = [{"id": m, "label": m} for m in dict.fromkeys(preferred + names)]
                    result.update(quick=options, deep=copy.deepcopy(options))
                    self.cache[provider] = (time.monotonic(), result)
                    return copy.deepcopy(result)
            except (requests.RequestException, ValueError, KeyError, TypeError) as exc:
                response = getattr(exc, "response", None)
                if response is not None and response.status_code in (401, 403):
                    result["warning"] = f"{spec.label} từ chối khóa hoặc quyền xem danh sách model."
                else:
                    result["warning"] = f"Không tải được danh sách model từ {spec.label}. Vui lòng thử lại."
            self.cache.pop(provider, None)
            return result

    def validate_selection(self, request):
        listing = self.get(request["provider"], refresh=True)
        if listing["warning"]:
            raise ValueError(listing["warning"])
        for role in ("quick", "deep"):
            if request[role + "_model"] not in {item["id"] for item in listing[role]}:
                raise ValueError("Model không thuộc danh mục hiện tại của nhà cung cấp đã chọn.")
