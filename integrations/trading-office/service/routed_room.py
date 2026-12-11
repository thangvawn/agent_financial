"""Launch the pinned graph with one short-lived Office bridge grant in its child environment."""

import json
import os
import subprocess
import sys
import threading
from pathlib import Path
from urllib.parse import urlsplit

from tradingagents.office.server import SessionManager, validate_request


class RoutedRoom(SessionManager):
    def start_routed(self, raw, grant):
        raw = dict(raw)
        news = raw.pop("public_news", None)
        provider = raw.get("provider")
        if provider not in {"local", "openai", "gemini", "anthropic"}:
            raise ValueError("Nhà cung cấp Office không hợp lệ.")
        # The graph's OpenAI-compatible client talks only to the private model bridge.
        request = validate_request({**raw, "provider": "openai"})
        config = self._run_config(request)
        if news and news["ticker"] == request["ticker"].upper():
            config["public_news"] = news
            vendors = config.setdefault("tool_vendors", {})
            fallback = vendors.get("get_news") or config["data_vendors"]["news_data"]
            if fallback == "default":
                from tradingagents.dataflows.router import VENDOR_METHODS
                fallback = ",".join(k for k in VENDOR_METHODS["get_news"] if k != "northstar")
            vendors["get_news"] = "northstar," + fallback
        endpoint = os.getenv(
            "NORTHSTAR_OFFICE_MODEL_BRIDGE_URL",
            "http://127.0.0.1:8000/api/v1/public/simulation/office/llm/v1",
        )
        url = urlsplit(endpoint)
        if (
            url.scheme not in {"http", "https"}
            or url.hostname not in {"127.0.0.1", "localhost", "::1", "app", "host.docker.internal"}
            or url.username
            or url.password
            or url.query
            or url.fragment
            or url.path != "/api/v1/public/simulation/office/llm/v1"
        ):
            raise ValueError("Địa chỉ model bridge Office không hợp lệ.")
        config.update(
            backend_url=endpoint, quick_think_backend_url=endpoint, deep_think_backend_url=endpoint
        )
        config.update(
            llm_provider="openai_compatible",
            quick_think_provider="openai_compatible",
            deep_think_provider="openai_compatible",
            openai_reasoning_effort=None,
        )
        request["provider"] = provider
        env = dict(os.environ)
        for name in (
            "OPENAI_API_KEY",
            "GEMINI_API_KEY",
            "GOOGLE_API_KEY",
            "ANTHROPIC_API_KEY",
            "DEEPSEEK_API_KEY",
            "NORTHSTAR_LOCAL_AI_TOKEN",
            "NORTHSTAR_LOCAL_AI_TOKEN_FILE",
            "OFFICE_ANTHROPIC_API_KEY",
        ):
            env.pop(name, None)
        no_proxy = ",".join(
            filter(None, (env.get("NO_PROXY") or env.get("no_proxy"), url.hostname))
        )
        env.update(NO_PROXY=no_proxy, no_proxy=no_proxy)
        env.update(
            OPENAI_COMPATIBLE_API_KEY=grant, OPENAI_BASE_URL=endpoint, PYTHON_DOTENV_DISABLED="1"
        )
        with self.lock:
            if self.active_id:
                raise RuntimeError("Another session is still running.")
            ident = self._new(request, "live")
            self.active_id = ident
            self.emit(ident, "session_started", title="Analysis started")
            process = None
            try:
                import tradingagents.office.worker as worker

                argv = [sys.executable, "-m", "tradingagents.office.worker"]
                if provider in {"gemini", "anthropic"}:
                    argv = [sys.executable, str(Path(__file__).with_name("compat_worker.py"))]
                process = subprocess.Popen(
                    argv,
                    stdin=subprocess.PIPE,
                    stdout=subprocess.PIPE,
                    stderr=subprocess.DEVNULL,
                    text=True,
                    start_new_session=True,
                    cwd=str(Path(worker.__file__).resolve().parents[2]),
                    env=env,
                )
                self.process = process
                process.stdin.write(
                    json.dumps({"request": request, "config": config, "demo": False}, default=str)
                )
                process.stdin.close()
                threading.Thread(target=self._watch, args=(ident, process), daemon=True).start()
            except BaseException:
                if process and process.poll() is None:
                    process.kill()
                    process.wait(timeout=3)
                self.active_id = None
                self.process = None
                self.emit(ident, "session_error", text="Unable to start analysis worker.")
                raise
            return ident
