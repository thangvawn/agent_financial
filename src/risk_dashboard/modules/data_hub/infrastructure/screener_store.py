"""Atomic local artifacts; does not open the application/user database."""

from __future__ import annotations

import json
import os
import re
from pathlib import Path
from tempfile import NamedTemporaryFile

# data_hub/infrastructure -> repository root (not src/data).
ROOT = Path(__file__).resolve().parents[5]
_DEFAULT_MAX_SNAPSHOTS = 3
_SNAPSHOT_ID_RE = re.compile(r"[a-f0-9]{24}")
_SNAPSHOT_FILE_RE = re.compile(r"^([a-f0-9]{24})\.json$")


def _default_max_snapshots() -> int:
    raw = os.getenv("VN_SCREENER_MAX_SNAPSHOTS", "").strip()
    if not raw:
        return _DEFAULT_MAX_SNAPSHOTS
    try:
        return max(1, int(raw))
    except ValueError:
        return _DEFAULT_MAX_SNAPSHOTS


def cache_root():
    return Path(os.getenv("VN_SCREENER_CACHE_DIR", str(ROOT / "data" / "vn_screener")))


class ScreenerStore:
    def __init__(self, root=None, *, max_snapshots: int | None = None):
        self.root = Path(root) if root else cache_root()
        self.max_snapshots = (
            max(1, int(max_snapshots)) if max_snapshots is not None else _default_max_snapshots()
        )

    def read(self, name):
        try:
            p = self.root / name
            if p.stat().st_size > 150_000_000:
                return {}
            result = json.loads(p.read_text())
            return result if isinstance(result, dict) else {}
        except (OSError, ValueError):
            return {}

    def write(self, name, payload):
        target = self.root / name
        target.parent.mkdir(parents=True, exist_ok=True)
        tmp = None
        try:
            with NamedTemporaryFile(
                mode="w", encoding="utf-8", dir=target.parent, delete=False
            ) as f:
                tmp = Path(f.name)
                json.dump(payload, f, ensure_ascii=False, allow_nan=False)
                f.flush()
                os.fsync(f.fileno())
            os.replace(tmp, target)
        finally:
            if tmp and tmp.exists():
                tmp.unlink()

    def input(self, symbol):
        if not re.fullmatch(r"[A-Z0-9]{2,12}", symbol):
            return {}
        return self.read(f"inputs/{symbol}.json")

    def save_snapshot(self, snapshot):
        key = snapshot["snapshot_id"]
        if not _SNAPSHOT_ID_RE.fullmatch(key):
            raise ValueError("Invalid snapshot id")
        path = f"snapshots/{key}.json"
        target = self.root / path
        if not target.exists():
            self.write(path, snapshot)
        else:
            os.utime(target, None)
        self.write("latest.json", {"snapshot_id": key})
        self.prune_snapshots(keep_ids={key})

    def prune_snapshots(
        self, max_snapshots: int | None = None, *, keep_ids: set[str] | None = None
    ) -> list[str]:
        """Remove old snapshots beyond `max_snapshots`, preserving `latest.json` target."""
        limit = self.max_snapshots if max_snapshots is None else max(1, int(max_snapshots))
        snapshots_dir = self.root / "snapshots"
        if not snapshots_dir.is_dir():
            return []

        pinned = set(keep_ids or ())
        latest_id = self.read("latest.json").get("snapshot_id", "")
        if isinstance(latest_id, str) and _SNAPSHOT_ID_RE.fullmatch(latest_id):
            pinned.add(latest_id)

        entries: list[tuple[int, str, Path]] = []
        for entry in snapshots_dir.iterdir():
            if not entry.is_file():
                continue
            match = _SNAPSHOT_FILE_RE.fullmatch(entry.name)
            if not match:
                continue
            try:
                stat = entry.stat()
            except FileNotFoundError:
                continue
            entries.append((stat.st_mtime_ns, match.group(1), entry))

        entries.sort(key=lambda item: (item[0], item[1]), reverse=True)
        kept: set[str] = {sid for _, sid, _ in entries if sid in pinned}
        for _, sid, _ in entries:
            if len(kept) >= limit:
                break
            kept.add(sid)

        deleted: list[str] = []
        for _, sid, path in entries:
            if sid in kept:
                continue
            try:
                path.unlink(missing_ok=True)
                deleted.append(sid)
            except OSError:
                continue
        return deleted

    def snapshot(self, key=None):
        key = key or self.read("latest.json").get("snapshot_id", "")
        if not _SNAPSHOT_ID_RE.fullmatch(key):
            return {}
        return self.read(f"snapshots/{key}.json")
