#!/usr/bin/env python3
"""Run pytest with temporary runtime paths set before application imports.

Usage:
  .venv/bin/python scripts/qa/run_isolated_tests.py -- tests/test_personal_library.py
  .venv/bin/python scripts/qa/run_isolated_tests.py -j auto -- tests/test_a.py tests/test_b.py
This isolates configured paths; it is not an OS filesystem or network sandbox.
"""

from __future__ import annotations

import argparse
import json
import os
import shutil
import signal
import subprocess
import sys
import tempfile
import time
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
from pathlib import Path
from uuid import uuid4

ROOT = Path(__file__).resolve().parents[2]
QA_ROOT = ROOT / "output/qa/isolated-tests"
MAX_KEEP_RUNS = 5


def positive_seconds(value: str) -> int:
    seconds = int(value)
    if seconds <= 0:
        raise argparse.ArgumentTypeError("timeout must be positive")
    return seconds


def parse_workers(value: str) -> int:
    if value == "auto":
        return max(1, min(os.cpu_count() or 2, 8))
    workers = int(value)
    if workers <= 0:
        raise argparse.ArgumentTypeError("workers must be positive or 'auto'")
    return workers


def prune_old_runs(keep: int = MAX_KEEP_RUNS) -> None:
    if not QA_ROOT.exists():
        return
    runs = sorted((p for p in QA_ROOT.iterdir() if p.is_dir()), key=lambda p: p.name, reverse=True)
    for stale in runs[keep:]:
        shutil.rmtree(stale, ignore_errors=True)


def stop_process(process: subprocess.Popen) -> None:
    def send(sig: int) -> None:
        try:
            if os.name == "posix":
                os.killpg(process.pid, sig)
            elif sig == signal.SIGTERM:
                process.terminate()
            else:
                process.kill()
        except ProcessLookupError:
            pass

    send(signal.SIGTERM)
    try:
        process.wait(timeout=5)
    except subprocess.TimeoutExpired:
        pass
    if os.name == "posix":
        send(signal.SIGKILL)
    else:
        process.kill()
    process.wait()


def build_isolated_env(scratch: Path) -> dict[str, str]:
    env = {
        **os.environ,
        "PYTHON_DOTENV_DISABLED": "1",
        "RISK_DASHBOARD_DB_PATH": str(scratch / "state.db"),
        "RISK_DASHBOARD_APP_STATE_DB": str(scratch / "state.db"),
        "RISK_DASHBOARD_SQLITE": str(scratch / "state.db"),
        "RISK_DASHBOARD_FINANCIAL_UPLOADS_DIR": str(scratch / "financial-uploads"),
        "VN_SCREENER_CACHE_DIR": str(scratch / "vn-screener"),
        "ENABLE_VN_SCREENER": "0",
        "MPLCONFIGDIR": str(scratch / "matplotlib"),
        "PYTEST_ADDOPTS": "",
        "ENABLE_TELEGRAM_NEWS_SCHEDULER": "0",
        "ENABLE_VN_MARKET_SCHEDULER": "0",
        "ENABLE_QUANTA_PAPER_WORKER": "0",
        "ENABLE_SOCIAL_WORKER": "0",
        "AI_ASSISTANT_AGENT_ENABLED": "0",
        "API_SECRET_KEY": "",
    }
    env["PYTHONPATH"] = os.pathsep.join(filter(None, [str(ROOT / "src"), env.get("PYTHONPATH")]))
    return env


def run_shard(
    shard_args: list[str], timeout: int, log_path: Path
) -> tuple[str, int, list[str], str, bool]:
    status, exit_code = "failed", 1
    with tempfile.TemporaryDirectory(prefix="northstar-tests-") as temporary:
        scratch = Path(temporary).resolve()
        env = build_isolated_env(scratch)
        command = [
            sys.executable, "-m", "pytest", *shard_args,
            "--basetemp", str(scratch / "pytest"),
            "-o", f"cache_dir={scratch / 'pytest-cache'}",
        ]
        with log_path.open("w", encoding="utf-8") as log:
            try:
                process = subprocess.Popen(
                    command, cwd=ROOT, env=env,
                    stdout=log, stderr=subprocess.STDOUT, start_new_session=True,
                )
                try:
                    exit_code = process.wait(timeout=timeout)
                    if exit_code < 0:
                        exit_code = 128 - exit_code
                    status = "passed" if exit_code == 0 else "failed"
                except subprocess.TimeoutExpired:
                    stop_process(process)
                    status, exit_code = "timed_out", 124
                except KeyboardInterrupt:
                    stop_process(process)
                    status, exit_code = "interrupted", 130
            except OSError as error:
                log.write(f"Cannot start pytest: {error}\n")
    return status, exit_code, command, str(scratch), not scratch.exists()


def split_shards(pytest_args: list[str], workers: int) -> list[list[str]]:
    if workers <= 1:
        return [pytest_args]
    flags: list[str] = []
    targets: list[str] = []
    skip_next = False
    for arg in pytest_args:
        if skip_next:
            flags.append(arg)
            skip_next = False
        elif arg.startswith("-"):
            flags.append(arg)
            if arg in {"-k", "-m", "-o", "--maxfail", "--tb", "-c", "--durations"}:
                skip_next = True
        else:
            targets.append(arg)
    if len(targets) <= 1:
        return [pytest_args]
    buckets: list[list[str]] = [[] for _ in range(min(workers, len(targets)))]
    for idx, target in enumerate(targets):
        buckets[idx % len(buckets)].append(target)
    return [[*flags, *bucket] for bucket in buckets if bucket]


def main(argv=None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--timeout", type=positive_seconds, default=600)
    parser.add_argument("-j", "--workers", type=parse_workers, default=1)
    parser.add_argument("pytest_args", nargs=argparse.REMAINDER)
    args = parser.parse_args(argv)
    pytest_args = args.pytest_args[1:] if args.pytest_args[:1] == ["--"] else args.pytest_args
    if any(v == "--basetemp" or v.startswith("--basetemp=") for v in pytest_args):
        parser.error("--basetemp is managed by this runner; choose tests after --")

    run_id = datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%SZ") + "-" + uuid4().hex[:8]
    output = QA_ROOT / run_id
    output.mkdir(parents=True)
    log_path = output / "pytest.log"
    started = time.monotonic()
    shards = split_shards(pytest_args, args.workers)
    print(f"Test log: {log_path} (workers={len(shards)})", flush=True)

    if len(shards) == 1:
        status, exit_code, command, scratch_str, scratch_removed = run_shard(
            shards[0], args.timeout, log_path
        )
    else:
        shard_logs = [output / f"shard-{i}.log" for i in range(len(shards))]
        with ThreadPoolExecutor(max_workers=len(shards)) as pool:
            results = list(
                pool.map(lambda it: run_shard(it[0], args.timeout, it[1]), zip(shards, shard_logs))
            )
        with log_path.open("w", encoding="utf-8") as merged:
            for i, slog in enumerate(shard_logs):
                merged.write(f"=== Shard {i + 1}/{len(shards)} ===\n")
                merged.write(slog.read_text(encoding="utf-8", errors="replace"))
        exit_code = max(r[1] for r in results)
        status = "passed" if exit_code == 0 else next(r[0] for r in results if r[1] != 0)
        command = results[0][2]
        scratch_str = ";".join(r[3] for r in results)
        scratch_removed = all(r[4] for r in results)

    report = {
        "status": status, "exit_code": exit_code, "workers": len(shards),
        "command": command, "duration_seconds": round(time.monotonic() - started, 3),
        "temporary_directory": scratch_str, "temporary_directory_removed": scratch_removed,
        "log": str(log_path),
    }
    report_path = output / "report.json"
    report_path.write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")
    prune_old_runs()
    print(log_path.read_text(encoding="utf-8", errors="replace")[-12000:], end="")
    print(f"\nResult: {status} (exit {exit_code})")
    print(f"Report: {report_path}")
    return exit_code


if __name__ == "__main__":
    raise SystemExit(main())
