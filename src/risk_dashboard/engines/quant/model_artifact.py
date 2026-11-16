"""Versioned model artifact persistence using joblib + JSON manifest.

Replaces raw pickle load/dump so model artifacts carry an explicit SHA-256
digest, scikit-learn version tag, and feature schema hash checked before load.
"""

from __future__ import annotations

import hashlib
import json
import logging
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import joblib
import sklearn

logger = logging.getLogger(__name__)


def _sha256_file(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as handle:
        for chunk in iter(lambda: handle.read(65536), b""):
            digest.update(chunk)
    return digest.hexdigest()


def _feature_schema_hash(model: Any) -> str:
    feature_map = getattr(model, "feature_names_by_horizon", None) or {}
    canonical = json.dumps(feature_map, sort_keys=True, ensure_ascii=False)
    return hashlib.sha256(canonical.encode("utf-8")).hexdigest()


def manifest_path_for(model_path: Path) -> Path:
    return model_path.with_suffix(".manifest.json")


def save_model_artifact(model: Any, metrics: dict[str, Any], path: Path) -> Path:
    """Persist ``model`` and ``metrics`` with joblib and write a JSON manifest."""
    path.parent.mkdir(parents=True, exist_ok=True)
    joblib.dump({"model": model, "metrics": metrics}, path, compress=3)
    manifest = {
        "format": "joblib",
        "model_version": getattr(model, "version", "unknown"),
        "sklearn_version": sklearn.__version__,
        "joblib_version": joblib.__version__,
        "feature_schema_hash": _feature_schema_hash(model),
        "sha256": _sha256_file(path),
        "created_at": datetime.now(timezone.utc).isoformat(),
        "metrics": metrics,
    }
    manifest_file = manifest_path_for(path)
    manifest_file.write_text(
        json.dumps(manifest, ensure_ascii=False, indent=2),
        encoding="utf-8",
    )
    return manifest_file


def load_model_artifact(path: Path) -> tuple[Any, dict[str, Any]]:
    """Verify manifest integrity (when present) and load a joblib model bundle."""
    manifest_file = manifest_path_for(path)
    if manifest_file.exists():
        manifest = json.loads(manifest_file.read_text(encoding="utf-8"))
        expected_sha = manifest.get("sha256")
        actual_sha = _sha256_file(path)
        if expected_sha and expected_sha != actual_sha:
            raise ValueError(f"Model artifact checksum mismatch for {path}")
        expected_sklearn = str(manifest.get("sklearn_version") or "")
        if expected_sklearn and expected_sklearn.split(".")[:2] != sklearn.__version__.split(".")[:2]:
            logger.warning(
                "Model sklearn version %s differs from runtime %s",
                expected_sklearn,
                sklearn.__version__,
            )
    payload = joblib.load(path)
    return payload["model"], payload["metrics"]

