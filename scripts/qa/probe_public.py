"""Measure a Northstar journey from outside the VPS and write one JSON line per sample."""
from __future__ import annotations

import argparse
import json
import os
import time
from datetime import datetime, timezone
from html.parser import HTMLParser
from pathlib import Path
from urllib.error import HTTPError
from urllib.parse import urljoin, urlsplit
from urllib.request import HTTPRedirectHandler, Request, build_opener


class EntryScript(HTMLParser):
    path = ""

    def handle_starttag(self, tag, attrs):
        attributes = dict(attrs)
        if tag == "script" and attributes.get("type") == "module":
            self.path = attributes.get("src", "")


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


def sample(base, token):
    opener = build_opener(NoRedirect)
    checks = {}

    def check(name, path, validate, *, auth=False):
        started = time.monotonic()
        status = None
        try:
            url = urljoin(base, path)
            if not path or urlsplit(url)[:2] != urlsplit(base)[:2]:
                raise ValueError("invalid same-origin resource")
            headers = {"Authorization": f"Bearer {token}"} if auth else {}
            with opener.open(Request(url, headers=headers), timeout=15) as res:
                status = res.status
                data = res.read(4_000_000)
                if status != 200 or not validate(data, res.headers):
                    raise ValueError("unexpected response")
            checks[name] = {"ok": True, "http": status}
            return data
        except (OSError, ValueError, HTTPError) as error:
            checks[name] = {"ok": False, "http": getattr(error, "code", status), "error": type(error).__name__}
        finally:
            checks[name]["seconds"] = round(time.monotonic() - started, 3)
        return b""

    page = check("home", "/", lambda b, h: b"northstar" in b.lower())
    entry = EntryScript()
    entry.feed(page.decode("utf-8", errors="replace"))
    check("javascript", entry.path, lambda b, h: bool(b) and "javascript" in h.get("Content-Type", ""))
    check("ready", "/ready", lambda b, h: json.loads(b).get("ready") is True or json.loads(b).get("status") == "ready")
    check("account", "/api/v1/public/auth/me", lambda b, h: bool(json.loads(b).get("profile", {}).get("account_id")), auth=True)
    check("financials", "/financials/VCB/company-workspace?period_mode=quarter&limit=4",
          lambda b, h: json.loads(b).get("company", {}).get("ticker") == "VCB")
    return {"at": datetime.now(timezone.utc).isoformat(), "ok": all(c["ok"] for c in checks.values()), "checks": checks}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("origin")
    parser.add_argument("output", type=Path)
    parser.add_argument("--samples", type=int, default=288)
    args = parser.parse_args()
    origin = urlsplit(args.origin)
    if origin.scheme != "https" and not (origin.scheme == "http" and origin.hostname == "127.0.0.1"):
        parser.error("Use the public HTTPS origin or local QA loopback.")
    token = os.environ.get("NORTHSTAR_QA_SESSION")
    if not token or args.samples < 1:
        parser.error("Set NORTHSTAR_QA_SESSION and choose at least one sample.")
    start = time.monotonic()
    for i in range(args.samples):
        if i:
            time.sleep(max(0, start + i * 300 - time.monotonic()))
        result = sample(args.origin, token)
        with args.output.open("a", encoding="utf-8") as log:
            log.write(json.dumps(result) + "\n")


if __name__ == "__main__":
    main()
