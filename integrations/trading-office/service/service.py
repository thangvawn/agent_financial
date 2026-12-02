"""Account-isolated TradingAgents Office runtime, reachable only over the shared Unix socket."""
from __future__ import annotations

from collections import OrderedDict
from contextlib import asynccontextmanager, contextmanager
import hashlib
import json
import os
from pathlib import Path
import re
import shutil
import tempfile
import threading

from fastapi import Body, FastAPI, HTTPException, Query
from tradingagents.default_config import build_default_config
from tradingagents.office.events import AGENTS
from tradingagents.office.direct import PROVIDER, PROVIDERS, DEFAULT_QUICK_MODEL, DEFAULT_DEEP_MODEL, BASE_URL
from tradingagents.office.models import ModelChoices
from tradingagents.office.server import SessionManager, TERMINAL

ROOT = Path(os.getenv("OFFICE_SESSIONS_DIR", "/var/lib/northstar-office"))
rooms = OrderedDict()
lock = threading.RLock()
start_lock = threading.Lock()
catalog = ModelChoices()


class AccountRoom(SessionManager):
    def import_archives(self):
        # An operator imports the original desktop recordings to one nominated account.
        # Reports written during a run already exist as sessions in this room.
        pass


@contextmanager
def room(owner):
    if not re.fullmatch(r"[a-f0-9]{64}", owner):
        raise HTTPException(404, "Không tìm thấy phòng.")
    with lock:
        if owner not in rooms:
            if len(rooms) >= 32:
                idle = next((k for k,(m,n) in rooms.items() if not n and not m.active_id), None)
                if idle is None:
                    raise HTTPException(503, "Office đang bận. Vui lòng thử lại.")
                del rooms[idle]
            root = ROOT / owner
            cfg = build_default_config()
            if cfg["data_vendors"].get("news_data") == "yfinance":
                cfg["tool_vendors"].setdefault("get_news", "yfinance,google_news_rss")
            cfg["twitter_source"] = os.getenv("TRADINGAGENTS_TWITTER_SOURCE", "").strip() or (
                "x" if os.getenv("X_BEARER_TOKEN", "").strip() else "disabled"
            )
            cfg["sentiment_reddit_enabled"] = bool(
                os.getenv("REDDIT_CLIENT_ID") or os.getenv("REDDIT_CLIENT_SECRET")
                or os.getenv("OFFICE_ENABLE_REDDIT_RSS", "").strip().lower() in {"1", "true", "yes"}
            )
            cfg.update(llm_provider=PROVIDER, backend_url=BASE_URL,
                       quick_think_llm=DEFAULT_QUICK_MODEL, deep_think_llm=DEFAULT_DEEP_MODEL,
                       output_language="Vietnamese", llm_max_retries=1,
                       results_dir=str(root/"results"), data_cache_dir=str(root/"cache"),
                       memory_log_path=str(root/"memory"/"trading_memory.md"))
            mgr = AccountRoom(root/"recordings", cfg)
            mgr.model_choices = catalog
            rooms[owner] = [mgr, 0]
        rooms.move_to_end(owner)
        rooms[owner][1] += 1
        manager = rooms[owner][0]
    try:
        yield manager
    finally:
        with lock:
            rooms[owner][1] -= 1


@asynccontextmanager
async def lifespan(_):
    yield
    for manager, _count in list(rooms.values()):
        manager.close()


app = FastAPI(docs_url=None, redoc_url=None, openapi_url=None, lifespan=lifespan)


@app.get("/health")
def health():
    return {"ready": True}


@app.get("/rooms/{owner}/bootstrap")
def bootstrap(owner: str):
    with room(owner) as m:
        configured = {p: spec.configured for p, spec in PROVIDERS.items()}
        defaults = dict(m.defaults)
        if not configured[defaults["provider"]] and any(configured.values()):
            defaults.update(provider=next(p for p in PROVIDERS if configured[p]), quick_model="", deep_model="")
        return {"agents": AGENTS, "defaults": defaults, "providers": list(PROVIDERS),
                "provider_labels": {p: spec.label for p, spec in PROVIDERS.items()},
                "provider_configured": configured, "mode":"live", "active_session_id":m.active_id}


@app.get("/rooms/{owner}/models")
def models(owner: str, provider: str = PROVIDER):
    if provider not in PROVIDERS:
        raise HTTPException(400, "Nhà cung cấp chưa được hỗ trợ.")
    with room(owner):
        return catalog.get(provider)


@app.get("/rooms/{owner}/sessions")
def sessions(owner: str):
    with room(owner) as m:
        return {"sessions":m.summaries()}


@app.post("/rooms/{owner}/sessions", status_code=201)
def start(owner: str, payload: dict = Body(...)):
    with room(owner) as m, start_lock:
        with lock:
            if sum(bool(x.active_id) for x,_ in rooms.values()) >= 3:
                raise HTTPException(409, "Đã có ba phiên đang phân tích. Vui lòng thử lại sau.")
        try:
            return {"id":m.start(payload)}
        except ValueError as exc:
            raise HTTPException(400, str(exc)[:320]) from exc
        except RuntimeError as exc:
            raise HTTPException(409, "Một phiên phân tích đang chạy.") from exc


@app.get("/rooms/{owner}/sessions/{sid}")
def detail(owner: str, sid: str):
    with room(owner) as m:
        try:
            return m.snapshot(sid)
        except KeyError as exc:
            raise HTTPException(404, "Không tìm thấy phiên.") from exc


@app.get("/rooms/{owner}/sessions/{sid}/events")
def events(owner: str, sid: str, after: int = Query(0, ge=0)):
    with room(owner) as m, m.lock:
        session = m.sessions.get(sid)
        if session is None:
            raise HTTPException(404, "Không tìm thấy phiên.")
        stream = session["events"]
        batch = stream[after:after+250]
        return {"events":batch, "terminal":session["status"] in TERMINAL and after+len(batch)>=len(stream)}


@app.delete("/rooms/{owner}/sessions/{sid}")
def delete_session(owner: str, sid: str):
    with room(owner) as m, m.lock:
        entry = m.sessions.get(sid)
        if entry is None or not re.fullmatch(r"[a-z0-9-]{1,80}", sid):
            raise HTTPException(404, "Không tìm thấy phiên.")
        if m.active_id == sid or entry["status"] not in TERMINAL:
            raise HTTPException(409, "Hãy đợi phiên kết thúc trước khi xóa.")
        # Move out of the recording loader's search path before retiring the in-memory entry.
        with tempfile.TemporaryDirectory(dir=m.root.parent, prefix=".deleted-") as trash:
            (m.root / sid).rename(Path(trash) / "recording")
            del m.sessions[sid]
        return {"id": sid}


@app.post("/rooms/{owner}/sessions/{sid}/cancel")
def cancel(owner: str, sid: str):
    with room(owner) as m:
        try:
            m.cancel(sid)
            return {"ok":True}
        except KeyError as exc:
            raise HTTPException(404, "Không tìm thấy phiên.") from exc


@app.post("/rooms/{owner}/recordings")
def import_recording(owner: str, payload: dict = Body(...)):
    """Private operator endpoint. Not forwarded by the public Northstar API."""
    meta, history = payload.get("session"), payload.get("events")
    if not isinstance(meta, dict) or meta.get("status") not in TERMINAL or not isinstance(history, list):
        raise HTTPException(422, "Chỉ nhập bản ghi đã kết thúc.")
    if not isinstance(meta.get("agents"), dict) or not isinstance(meta.get("reports"), dict):
        raise HTTPException(422, "Bản ghi thiếu nội dung Office.")
    if not all(isinstance(ev,dict) and ev.get("seq")==i and isinstance(ev.get("type"),str)
               for i,ev in enumerate(history,1)):
        raise HTTPException(422, "Nhật ký sự kiện không liên tục.")
    required = ("ticker","date","created_at","mode")
    if not all(isinstance(meta.get(field),str) for field in required):
        raise HTTPException(422, "Bản ghi thiếu mã, ngày hoặc chế độ.")
    serialized = json.dumps(payload, ensure_ascii=False, sort_keys=True, separators=(",",":")).encode()
    sid = "import-"+hashlib.sha256(serialized).hexdigest()[:32]
    meta = {k:meta[k] for k in ("ticker","date","created_at","mode","status","agents","reports","settings",
                                "report_quality","report_owners","final_rating","error") if k in meta}
    meta.update(id=sid, event_count=len(history))
    with room(owner) as m, m.lock:
        if sid in m.sessions:
            return {"id":sid,"imported":False}
        staged = Path(tempfile.mkdtemp(prefix=".incoming-",dir=m.root))
        try:
            (staged/"session.json").write_text(json.dumps(meta,ensure_ascii=False),encoding="utf8")
            (staged/"events.jsonl").write_text("".join(json.dumps(ev,ensure_ascii=False)+"\n" for ev in history),encoding="utf8")
            staged.rename(m.root/sid)
            m.sessions[sid] = {**meta, "events":history}
        finally:
            if staged.exists():
                shutil.rmtree(staged)
        return {"id":sid,"imported":True}
