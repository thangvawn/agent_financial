"""Local runner: python -m risk_dashboard.modules.learning.research.worker [--once]."""

import argparse
import asyncio
import hashlib
import json
import logging
import time
from contextlib import suppress

import httpx
from dotenv import load_dotenv

from . import credentials, sources, store
from .sandbox import Sandbox
from .settings import JOB_SECONDS
from .translation import batches, translate, translate_with_protected_math

LOG = logging.getLogger(__name__)
WORK = "/work/job"


def messages(items):
    return [
        str(x.get("message") or x.get("code") or "")[:240] if isinstance(x, dict) else str(x)[:240]
        for x in (items or [])[:30]
    ]


async def process(job):
    config = json.loads(job["config"])
    config["provider"] = job["billing_provider"]
    credentials.execution_key(job["owner"], job["billing_provider"])
    original, tex = store.inputs(job)
    metadata = json.loads(job["metadata"])
    # The curated catalog records the language of the publisher's actual paper.
    # An uploaded PDF is user-selected and still needs language detection.
    source_lang = (metadata.get("catalog") or {}).get("source_language")
    if original is None:
        original, tex, metadata = await sources.fetch(job["source"])
        # Keep fetched bytes for a retry even if container setup fails.
        store.save_inputs(job, original, tex, metadata.get("title") or job["title"], metadata)
    elif (
        job["source"].startswith("doi:10.21105/joss.")
        and not tex
        and not metadata.get("source_format")
    ):
        async with httpx.AsyncClient(timeout=25, trust_env=False, follow_redirects=False) as client:
            tex = await sources.joss_fulltext(client, job["source"].split(":", 1)[1])
        metadata["source_format"] = "joss_jats" if tex else "pdf"
    store.update(job, status="preparing")
    async with (
        Sandbox() as box,
        httpx.AsyncClient(timeout=55, follow_redirects=False, trust_env=False) as ai,
    ):
        info = await box.helper("original", original)
        if info.get("author") and not metadata.get("authors"):
            metadata["authors"] = [info["author"]]
        title = metadata.get("title") or info["title"] or job["title"]
        cached = store.save_inputs(job, original, tex, title, metadata)
        if cached:
            review = json.loads(cached["review"])
            review["reused"] = True
            return (
                cached["translated"],
                cached["pages"],
                cached["translated_pages"],
                cached["route"],
                json.loads(cached["warnings"]),
                review,
            )
        store.update(job, pages=info["pages"])
        if tex:
            await box.helper("tex", tex)
        source_file = "/work/source.tex" if tex else "/work/original.pdf"
        if not tex and job["source"].startswith("doi:10.21105/joss."):
            source_file = await box.joss_pdf_input()
        fetched = await box.rosettex("fetch", source_file, "-o", WORK)
        route = fetched.get("route")
        if route not in {"tex", "pdf"}:
            raise ValueError("Không xác định được tuyến dịch Rosettex.")
        source_args = (
            ["--from", source_lang]
            if job["source"] != "upload" and source_lang in {"en", "vi", "fr"}
            else []
        )
        prepared = await box.rosettex("prepare", WORK, "--lang", job["language"], *source_args)
        if not prepared.get("ok"):
            raise ValueError("Rosettex không chuẩn bị được tài liệu.")
        records = await box.helper(
            "sheets", json.dumps(config["terms"], ensure_ascii=False).encode()
        )
        by_id = {r["id"]: r for r in records}
        manifest = hashlib.sha256(
            json.dumps(records, ensure_ascii=False, sort_keys=True).encode()
        ).hexdigest()
        saved = store.draft(job, manifest)
        if saved:
            await box.helper(
                "answers", json.dumps(list(saved.values()), ensure_ascii=False).encode()
            )
        counters = [job["input_tokens"], job["output_tokens"]]
        cost = job["cost_usd"]
        store.update(job, status="translating", route=route, total=len(records), done=len(saved))

        async def write(rows, hints=None):
            nonlocal cost
            protected = [r for r in rows if hints and any("⟦" in text for text in hints[r["id"]])]
            protected_ids = {r["id"] for r in protected}
            groups = list(batches([r for r in rows if r["id"] not in protected_ids]))
            groups.extend([r] for r in protected)
            for group in groups:
                feedback = {
                    r["id"]: {
                        "previous": saved.get(r["id"], {}).get("translation", ""),
                        "issues": hints[r["id"]],
                    }
                    for r in group
                    if hints and r["id"] in hints
                }
                if group[0]["id"] in protected_ids:
                    answers, usage = await translate_with_protected_math(
                        ai, group[0], job["language"], config, owner=job["owner"]
                    )
                else:
                    answers, usage = await translate(
                        ai, group, job["language"], config, feedback, owner=job["owner"]
                    )
                counters[0] += int(usage.get("prompt_tokens") or 0)
                counters[1] += int(usage.get("completion_tokens") or 0)
                if isinstance(usage.get("cost"), (int, float)):
                    cost = (cost or 0) + usage["cost"]
                saved.update({r["id"]: r for r in answers})
                store.checkpoint(job, manifest, saved, *counters, cost)
                await box.helper("answers", json.dumps(answers, ensure_ascii=False).encode())

        await write([r for r in records if r["id"] not in saved])
        for repair in range(7):
            store.update(job, status="validating")
            check = await box.rosettex("check", WORK)
            hints = {}
            warnings = messages(check.get("warnings"))
            if not check.get("ok"):
                for e in check.get("errors", []):
                    hints.setdefault(e.get("id"), []).append(str(e.get("message", ""))[:400])
                for sid in check.get("missing", []):
                    hints[sid] = ["Missing translation"]
            else:
                store.update(job, status="building")
                for _ in range(4):
                    build = await box.rosettex(
                        "build", WORK, "--out", "/work/translated.pdf", "--budget", "90"
                    )
                    if build.get("state") != "partial":
                        break
                if build.get("ok") and build.get("state") == "done":
                    warnings.extend(messages(build.get("warnings")))
                    kept = build.get("kept_source") or {}
                    report = await box.helper("build_report")
                    if kept and set(by_id).issubset(set(kept)):
                        reasons = ", ".join(
                            sorted(set(str(x)[:80] for x in report["kept"].values()))
                        )
                        raise ValueError(
                            "Bố cục PDF buộc Rosettex giữ nguyên văn bản. Hãy dùng nguồn LaTeX. "
                            + reasons
                        )
                    if metadata.get("source_note"):
                        warnings.append(metadata["source_note"])
                    if metadata.get("source_format") == "joss_jats":
                        warnings.append(
                            "Bản dịch được dàn trang từ toàn văn XML do JOSS công bố; PDF gốc của tạp chí vẫn có trong trình đọc."
                        )
                    if report.get("layout"):
                        warnings.append(
                            "Một số vùng bố cục PDF được giữ nguyên. Đối chiếu với bản gốc khi đọc hình, bảng và chú thích."
                        )
                    if kept:
                        warnings.append(
                            "Rosettex giữ lại một số đoạn nguồn; kiểm tra bản dịch song song."
                        )
                    store.update(job, status="reviewing")
                    result = await box.rosettex("review", WORK)
                    if not result.get("ok") or result.get("translated") != result.get("segments"):
                        raise ValueError("Chưa dịch đủ số đoạn Rosettex yêu cầu.")
                    output = await box.helper("result")
                    return (
                        await box.pdf(),
                        info["pages"],
                        output["pages"],
                        route,
                        warnings[:31],
                        {
                            "checked": True,
                            "segments": result["segments"],
                            "repairs": repair,
                            "version": config["version"],
                            "kept_segments": len(kept),
                            "pdf_font_normalized": source_file == "/work/joss.pdf",
                        },
                    )
                for issue in build.get("diagnosis") or []:
                    sid = issue.get("segment") or issue.get("id")
                    hints.setdefault(sid, []).append(
                        str(issue.get("message") or issue.get("hint") or issue.get("code"))[:300]
                    )
            fix = [by_id[sid] for sid in hints if sid in by_id]
            if repair == 6 or not fix:
                reason = "; ".join(str(v[0]) for v in hints.values())[:240]
                raise ValueError("Rosettex chưa chấp nhận bản dịch hoặc bố cục. " + reason)
            store.update(job, status="repairing")
            await write(fix, hints)


async def execute(job):
    task = asyncio.create_task(process(job))
    deadline = time.monotonic() + JOB_SECONDS
    try:
        while not task.done():
            remaining = deadline - time.monotonic()
            if remaining <= 0:
                raise TimeoutError()
            await asyncio.wait({task}, timeout=min(2, remaining))
            if not task.done():
                store.update(job)
        # Closing the disposable container is part of the job, including on a cache hit.
        result = await task
        store.finish(job, *result)
    except store.LostClaim:
        pass
    except Exception as exc:
        if isinstance(exc, (asyncio.TimeoutError, TimeoutError)):
            error = "Tác vụ vượt thời gian xử lý. Có thể thử lại với tài liệu ngắn hơn."
        elif isinstance(exc, httpx.HTTPStatusError):
            error = f"Nguồn không cho tải tài liệu (HTTP {exc.response.status_code})."
        elif isinstance(exc, httpx.TransportError):
            error = "Không kết nối được nguồn tài liệu."
        elif isinstance(exc, ValueError):
            error = str(exc)[:500]
        else:
            error = "Worker gặp lỗi khi xử lý tài liệu."
            LOG.error("Paper %s failed: %s", job["id"], type(exc).__name__)
        with suppress(store.LostClaim):
            store.update(job, status="failed", error=error)
    finally:
        task.cancel()
        await asyncio.gather(task, return_exceptions=True)


async def run(once=False):
    while True:
        job = store.claim()
        if job:
            await execute(job)
        if once:
            return
        if not job:
            await asyncio.sleep(1)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--once", action="store_true")
    args = parser.parse_args()
    load_dotenv()
    asyncio.run(run(args.once))
