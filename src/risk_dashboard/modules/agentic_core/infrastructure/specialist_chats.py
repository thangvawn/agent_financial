"""Specialist transcripts live outside the legacy tutor and account-wide memory stores."""

import json
import unicodedata
from dataclasses import dataclass
from datetime import datetime, timezone
from uuid import uuid4

from risk_dashboard.platform.database import open_db


class StaleChat(Exception):
    pass


def _now():
    return datetime.now(timezone.utc).isoformat(timespec="microseconds")


def _fold(value):
    return "".join(
        c
        for c in unicodedata.normalize("NFD", value.casefold().replace("đ", "d"))
        if not unicodedata.combining(c)
    )


@dataclass(frozen=True)
class ChatSpace:
    owner: str
    agent: str
    scope: str = ""

    def _owned(self, db, chat_id):
        row = db.execute(
            "SELECT id,title,revision FROM specialist_chats WHERE owner=? AND agent=? AND scope=? AND id=?",
            (self.owner, self.agent, self.scope, chat_id),
        ).fetchone()
        if row is None:
            raise LookupError("Không tìm thấy cuộc chat trong trợ lý này.")
        return dict(row)

    def list(self, query="", offset=0):
        with open_db() as db:
            db.create_function("fold_chat", 1, _fold, deterministic=True)
            params = [self.owner, self.agent, self.scope]
            match = ""
            if query.strip():
                term = _fold(query.strip())
                match = """ AND (instr(fold_chat(c.title),?) OR EXISTS (
                    SELECT 1 FROM specialist_chat_turns t WHERE t.chat_id=c.id AND
                    (instr(fold_chat(t.question),?) OR instr(fold_chat(t.answer),?))))"""
                params.extend([term, term, term])
            rows = db.execute(
                "SELECT c.id,c.title,c.revision FROM specialist_chats c WHERE c.owner=? AND c.agent=? AND c.scope=?"
                + match
                + " ORDER BY c.opened_at DESC,c.id LIMIT 51 OFFSET ?",
                (*params, offset),
            ).fetchall()
            return {"items": [dict(row) for row in rows[:50]], "has_more": len(rows) > 50}

    def create(self, key):
        with open_db() as db:
            db.execute(
                "INSERT INTO specialist_chats(id,owner,agent,scope,create_key,opened_at) VALUES(?,?,?,?,?,?) "
                "ON CONFLICT(owner,agent,scope,create_key) DO NOTHING",
                (str(uuid4()), self.owner, self.agent, self.scope, key, _now()),
            )
            row = db.execute(
                "SELECT id FROM specialist_chats WHERE owner=? AND agent=? AND scope=? AND create_key=?",
                (self.owner, self.agent, self.scope, key),
            ).fetchone()
            return self._read(db, row["id"])

    def _read(self, db, chat_id):
        chat = self._owned(db, chat_id)
        rows = db.execute(
            "SELECT sequence,question,reply_json,subject FROM specialist_chat_turns WHERE chat_id=? ORDER BY sequence",
            (chat_id,),
        ).fetchall()
        return {
            **chat,
            "turns": [
                {
                    "sequence": r["sequence"],
                    "question": r["question"],
                    "reply": json.loads(r["reply_json"]),
                    "subject": r["subject"],
                }
                for r in rows
            ],
        }

    def read(self, chat_id, select=False):
        with open_db() as db:
            db.execute("BEGIN IMMEDIATE" if select else "BEGIN")
            chat = self._read(db, chat_id)
            if select:
                db.execute("UPDATE specialist_chats SET opened_at=? WHERE id=?", (_now(), chat_id))
            return chat

    def delete(self, chat_id):
        with open_db() as db:
            removed = db.execute(
                "DELETE FROM specialist_chats WHERE id=? AND owner=? AND agent=? AND scope=?",
                (chat_id, self.owner, self.agent, self.scope),
            )
            if not removed.rowcount:
                raise LookupError("Không tìm thấy cuộc chat trong trợ lý này.")

    def _check_turn(self, db, chat_id, request_id, revision, fingerprint):
        chat = self._owned(db, chat_id)
        duplicate = db.execute(
            "SELECT fingerprint FROM specialist_chat_turns WHERE chat_id=? AND request_id=?",
            (chat_id, request_id),
        ).fetchone()
        if duplicate:
            if duplicate["fingerprint"] != fingerprint:
                raise StaleChat("Mã lượt gửi đã dùng cho nội dung khác.")
            return True
        if chat["revision"] != revision:
            raise StaleChat("Cuộc chat đã thay đổi ở tab khác. Hãy đọc lượt mới rồi gửi lại.")
        return False

    def prepare(self, chat_id, request_id, revision, fingerprint):
        with open_db() as db:
            db.execute("BEGIN IMMEDIATE")
            if self._check_turn(db, chat_id, request_id, revision, fingerprint):
                return self._read(db, chat_id), []
            db.execute("UPDATE specialist_chats SET opened_at=? WHERE id=?", (_now(), chat_id))
            rows = db.execute(
                "SELECT question,reply_json,subject FROM specialist_chat_turns WHERE chat_id=? ORDER BY sequence DESC LIMIT 12",
                (chat_id,),
            ).fetchall()
            history = []
            budget = 24000
            for row in rows:
                reply = json.loads(row["reply_json"])
                answer = {
                    k: reply[k]
                    for k in ("answer", "bullets", "suggested_dsl", "source", "citations")
                    if reply.get(k)
                }
                content = json.dumps(answer, ensure_ascii=False)
                question = (
                    f"[{row['subject']}] {row['question']}" if row["subject"] else row["question"]
                )
                if len(content) + len(question) > budget:
                    break
                budget -= len(content) + len(question)
                history[0:0] = [
                    {"role": "user", "content": question},
                    {"role": "assistant", "content": content},
                ]
            return None, history

    def append(self, chat_id, request_id, revision, fingerprint, question, reply, subject):
        with open_db() as db:
            db.execute("BEGIN IMMEDIATE")
            if not self._check_turn(db, chat_id, request_id, revision, fingerprint):
                db.execute(
                    "INSERT INTO specialist_chat_turns VALUES (?,?,?,?,?,?,?,?)",
                    (
                        chat_id,
                        revision + 1,
                        request_id,
                        fingerprint,
                        question,
                        reply["answer"],
                        json.dumps(reply, ensure_ascii=False),
                        subject,
                    ),
                )
                db.execute(
                    "UPDATE specialist_chats SET revision=revision+1, title=CASE WHEN revision=0 THEN ? ELSE title END WHERE id=?",
                    (question[:80], chat_id),
                )
            return self._read(db, chat_id)
