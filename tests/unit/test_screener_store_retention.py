from __future__ import annotations

import os
from pathlib import Path

from risk_dashboard.modules.data_hub.infrastructure.screener_store import ScreenerStore


def _snap(idx: int) -> dict:
    return {"snapshot_id": f"{idx:024x}", "rows": [], "seq": idx}


def test_screener_store_retains_latest_n_snapshots(tmp_path: Path):
    store = ScreenerStore(tmp_path, max_snapshots=3)
    for i in range(1, 7):
        snap = _snap(i)
        store.save_snapshot(snap)
        snap_file = tmp_path / "snapshots" / f"{snap['snapshot_id']}.json"
        os.utime(snap_file, (1_700_000_000 + i * 10, 1_700_000_000 + i * 10))

    remaining = sorted(p.stem for p in (tmp_path / "snapshots").glob("*.json"))
    assert remaining == [f"{4:024x}", f"{5:024x}", f"{6:024x}"]
    assert store.snapshot()["seq"] == 6
    assert store.snapshot(f"{1:024x}") == {}


def test_screener_store_preserves_pinned_latest_and_non_snapshot_files(
    tmp_path: Path, monkeypatch
):
    monkeypatch.setenv("VN_SCREENER_MAX_SNAPSHOTS", "2")
    store = ScreenerStore(tmp_path)

    for i in range(1, 5):
        snap = _snap(i)
        store.write(f"snapshots/{snap['snapshot_id']}.json", snap)
        os.utime(
            tmp_path / "snapshots" / f"{snap['snapshot_id']}.json",
            (1_700_000_000 + i * 10, 1_700_000_000 + i * 10),
        )

    # Pin snapshot 1 in latest.json even though it has the oldest mtime,
    # and keep unrelated lock/temp artifacts intact.
    store.write("latest.json", {"snapshot_id": f"{1:024x}"})
    lock_file = tmp_path / "job.lock"
    lock_file.write_text("", encoding="utf-8")
    sidecar = tmp_path / "snapshots" / "active.lock"
    sidecar.write_text("locked", encoding="utf-8")

    deleted = store.prune_snapshots()
    assert set(deleted) == {f"{2:024x}", f"{3:024x}"}
    remaining = {p.name for p in (tmp_path / "snapshots").iterdir()}
    assert remaining == {f"{1:024x}.json", f"{4:024x}.json", "active.lock"}
    assert lock_file.exists()
    assert store.snapshot()["seq"] == 1


def test_resaving_existing_snapshot_refreshes_retention_order(tmp_path: Path):
    store = ScreenerStore(tmp_path, max_snapshots=2)
    s1, s2, s3 = _snap(1), _snap(2), _snap(3)

    store.save_snapshot(s1)
    os.utime(tmp_path / "snapshots" / f"{s1['snapshot_id']}.json", (1000, 1000))
    store.save_snapshot(s2)
    os.utime(tmp_path / "snapshots" / f"{s2['snapshot_id']}.json", (2000, 2000))

    # Re-saving s1 refreshes its mtime so s2 is pruned when s3 arrives.
    store.save_snapshot(s1)
    store.save_snapshot(s3)

    remaining = {p.stem for p in (tmp_path / "snapshots").glob("*.json")}
    assert remaining == {s1["snapshot_id"], s3["snapshot_id"]}
    assert store.snapshot()["seq"] == 3
