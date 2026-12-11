"""Account-owned queue and attachments. A worker lease fences every result write."""

import json
import time
import uuid

from fastapi import HTTPException

from risk_dashboard.platform.database import open_db

from .credentials import active_provider, require_key
from .settings import ACTIVE, configuration, fingerprint

PUBLIC = (
    "id,source,language,title,metadata,status,route,pages,translated_pages,done,total,"
    "attempt,input_tokens,output_tokens,cost_usd,review,warnings,error,created,updated,billing_provider"
)


def public(row):
    result = dict(row)
    for key in ("metadata", "warnings", "review"):
        result[key] = json.loads(result[key])
    catalog = result["metadata"].get("catalog")
    if catalog and result["source"] != "upload":
        for key in ("authors", "year", "license", "url"):
            if not result["metadata"].get(key) and catalog.get(key):
                result["metadata"][key] = catalog[key]
    return result


def list_papers(owner):
    with open_db() as db:
        return [
            public(r)
            for r in db.execute(
                f"SELECT {PUBLIC} FROM research_papers WHERE owner=? ORDER BY created DESC",
                (owner,),
            )
        ]


def get(owner, pid):
    with open_db() as db:
        row = db.execute(
            f"SELECT {PUBLIC} FROM research_papers WHERE owner=? AND id=?", (owner, pid)
        ).fetchone()
        if row is None:
            raise HTTPException(404, "Không tìm thấy tài liệu.")
        return public(row)


def create(owner, source, title, language, original=None, provider=None, *, catalog=None):
    active = active_provider(owner)
    if provider is not None and provider != active:
        raise HTTPException(409, "Dịch vụ AI đã đổi. Hãy tải lại trang để dùng cấu hình hiện tại.")
    provider = active
    if provider != "local":
        require_key(owner, provider)
    config = configuration(language, provider)
    key = fingerprint(original) if original is not None else source
    now = time.time()
    pid = uuid.uuid4().hex
    with open_db() as db:
        db.execute("BEGIN IMMEDIATE")
        existing = db.execute(
            "SELECT id FROM research_papers WHERE owner=? AND source_key=? "
            "AND language=? AND config=?",
            (owner, key, language, config),
        ).fetchone()
        if existing:
            pid = existing["id"]
            if catalog:
                # Also recognize a paper imported manually before the catalog link existed.
                db.execute(
                    """UPDATE research_papers SET metadata=json_set(metadata, '$.catalog', json(?))
                              WHERE id=? AND (json_extract(metadata, '$.catalog.id') IS NULL
                                              OR json_extract(metadata, '$.catalog.id')=?)""",
                    (json.dumps(catalog, ensure_ascii=False), pid, catalog["id"]),
                )
        else:
            if (
                db.execute(
                    "SELECT count(*) FROM research_papers WHERE owner=?", (owner,)
                ).fetchone()[0]
                >= 30
            ):
                raise HTTPException(
                    409, "Thư viện đã đủ 30 tài liệu. Hãy xóa tài liệu trước khi thêm."
                )
            db.execute(
                """INSERT INTO research_papers(id,owner,source,source_key,title,language,
                                               config,created,updated,billing_provider,metadata)
                       VALUES(?,?,?,?,?,?,?,?,?,?,?)""",
                (
                    pid,
                    owner,
                    source,
                    key,
                    title,
                    language,
                    config,
                    now,
                    now,
                    provider,
                    json.dumps({"catalog": catalog} if catalog else {}, ensure_ascii=False),
                ),
            )
            db.execute(
                "INSERT INTO research_assets(paper_id,original) VALUES(?,?)", (pid, original)
            )
    return get(owner, pid)


def action(owner, pid, operation):
    with open_db() as db:
        db.execute("BEGIN IMMEDIATE")
        row = db.execute(
            "SELECT status,billing_provider,language,config,source_key FROM research_papers "
            "WHERE owner=? AND id=?",
            (owner, pid),
        ).fetchone()
        if not row:
            raise HTTPException(404, "Không tìm thấy tài liệu.")
        if operation == "delete":
            db.execute("DELETE FROM research_drafts WHERE paper_id=?", (pid,))
            db.execute("DELETE FROM research_assets WHERE paper_id=?", (pid,))
            db.execute("DELETE FROM research_papers WHERE id=?", (pid,))
            return
        if operation == "cancel" and row[0] in ACTIVE | {"queued"}:
            db.execute(
                "UPDATE research_papers SET status='cancelled',claim=NULL,lease_until=NULL,"
                "updated=? WHERE id=?",
                (time.time(), pid),
            )
        elif operation == "retry" and row[0] in {"failed", "cancelled"}:
            provider = active_provider(owner, db)
            if provider != "local":
                require_key(owner, provider)
            config = row["config"]
            if provider != row["billing_provider"]:
                config = configuration(row["language"], provider)
                existing = db.execute(
                    """SELECT id FROM research_papers WHERE owner=? AND source_key=?
                    AND language=? AND config=? AND id<>?""",
                    (owner, row["source_key"], row["language"], config, pid),
                ).fetchone()
                if existing:
                    raise HTTPException(
                        409,
                        "Tài liệu đã có tác vụ cho dịch vụ đang chọn. Mở tác vụ đó trong thư viện.",
                    )
                db.execute("DELETE FROM research_drafts WHERE paper_id=?", (pid,))
            db.execute(
                """UPDATE research_papers SET status='queued',attempt=attempt+1,done=0,total=0,
                       error=NULL,warnings='[]',billing_provider=?,config=?,updated=? WHERE id=?""",
                (provider, config, time.time(), pid),
            )
        else:
            raise HTTPException(409, "Trạng thái tác vụ đã thay đổi.")
    return get(owner, pid)


def file(owner, pid, translated):
    column = "translated" if translated else "original"
    condition = "p.status='completed'" if translated else "p.pages IS NOT NULL"
    with open_db() as db:
        row = db.execute(
            f"""SELECT a.{column} FROM research_assets a JOIN research_papers p ON p.id=a.paper_id
                         WHERE p.owner=? AND p.id=? AND {condition}""",
            (owner, pid),
        ).fetchone()
    if not row or not row[0]:
        raise HTTPException(404, "PDF chưa sẵn sàng.")
    return row[0]


class LostClaim(Exception):
    pass


def claim():
    now = time.time()
    with open_db() as db:
        db.execute("BEGIN IMMEDIATE")
        db.execute(
            """UPDATE research_papers SET status='failed',
                   error='Worker bị gián đoạn. Có thể thử lại.',
                   claim=NULL,lease_until=NULL,updated=? WHERE claim IS NOT NULL
                   AND lease_until<?""",
            (now, now),
        )
        row = db.execute(
            "SELECT * FROM research_papers WHERE status='queued' ORDER BY created LIMIT 1"
        ).fetchone()
        if not row:
            return None
        token = uuid.uuid4().hex
        db.execute(
            "UPDATE research_papers SET status='fetching',claim=?,lease_until=?,updated=? "
            "WHERE id=?",
            (token, now + 50, now, row["id"]),
        )
        return {**dict(row), "claim": token}


def update(job, **fields):
    fields["updated"] = time.time()
    fields["lease_until"] = (
        fields["updated"] + 50 if fields.get("status") not in {"completed", "failed"} else None
    )
    if fields["lease_until"] is None:
        fields["claim"] = None
    with open_db() as db:
        changed = db.execute(
            "UPDATE research_papers SET "
            + ",".join(key + "=?" for key in fields)
            + " WHERE id=? AND claim=?",
            (*fields.values(), job["id"], job["claim"]),
        ).rowcount
        if not changed:
            raise LostClaim()


def inputs(job):
    with open_db() as db:
        r = db.execute(
            "SELECT original,tex FROM research_assets WHERE paper_id=?", (job["id"],)
        ).fetchone()
        if not r:
            raise LostClaim()
        return tuple(r)


def save_inputs(job, original, tex, title, metadata):
    digest = fingerprint(original, tex)
    with open_db() as db:
        db.execute("BEGIN IMMEDIATE")
        if not db.execute(
            "UPDATE research_papers SET title=?,metadata=json_patch(metadata, ?) WHERE id=? AND claim=?",
            (title, json.dumps(metadata), job["id"], job["claim"]),
        ).rowcount:
            raise LostClaim()
        db.execute(
            "UPDATE research_assets SET original=?,tex=?,digest=? WHERE paper_id=?",
            (original, tex, digest, job["id"]),
        )
        cached = db.execute(
            """SELECT a.translated,p.pages,p.translated_pages,p.route,p.warnings,p.review
          FROM research_assets a JOIN research_papers p ON p.id=a.paper_id
          WHERE a.digest=? AND p.owner=? AND p.language=? AND p.config=?
             AND p.status='completed' LIMIT 1""",
            (digest, job["owner"], job["language"], job["config"]),
        ).fetchone()
    return cached


def finish(job, pdf, pages, translated_pages, route, warnings, review):
    with open_db() as db:
        changed = db.execute(
            """UPDATE research_papers SET status='completed',claim=NULL,lease_until=NULL,pages=?,
                        translated_pages=?,route=?,warnings=?,review=?,updated=?
                        WHERE id=? AND claim=?""",
            (
                pages,
                translated_pages,
                route,
                json.dumps(warnings),
                json.dumps(review),
                time.time(),
                job["id"],
                job["claim"],
            ),
        ).rowcount
        if not changed:
            raise LostClaim()
        db.execute("DELETE FROM research_drafts WHERE paper_id=?", (job["id"],))
        db.execute("UPDATE research_assets SET translated=? WHERE paper_id=?", (pdf, job["id"]))


def draft(job, manifest):
    with open_db() as db:
        row = db.execute(
            "SELECT answers FROM research_drafts WHERE paper_id=? AND manifest=?",
            (job["id"], manifest),
        ).fetchone()
        return json.loads(row[0]) if row else {}


def checkpoint(job, manifest, answers, input_tokens, output_tokens, cost):
    with open_db() as db:
        changed = db.execute(
            """UPDATE research_papers SET done=?,input_tokens=?,output_tokens=?,cost_usd=?,
                            updated=? WHERE id=? AND claim=?""",
            (len(answers), input_tokens, output_tokens, cost, time.time(), job["id"], job["claim"]),
        ).rowcount
        if not changed:
            raise LostClaim()
        db.execute(
            """INSERT INTO research_drafts(paper_id,manifest,answers) VALUES(?,?,?)
                    ON CONFLICT(paper_id) DO UPDATE SET manifest=excluded.manifest,
                                                       answers=excluded.answers""",
            (job["id"], manifest, json.dumps(answers, ensure_ascii=False)),
        )
