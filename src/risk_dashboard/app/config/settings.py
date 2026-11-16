from __future__ import annotations

import os
from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path

from risk_dashboard.platform.database.config import get_db_path

DEFAULT_ALLOWED_ORIGINS = (
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "http://localhost:8000",
    "http://127.0.0.1:8000",
)


def parse_allowed_origins() -> tuple[str, ...]:
    raw = os.getenv("ALLOWED_ORIGINS", "").strip()
    if not raw:
        return DEFAULT_ALLOWED_ORIGINS
    parsed = tuple(
        origin.strip().rstrip("/")
        for origin in raw.split(",")
        if origin.strip() and origin.strip() != "*"
    )
    return parsed or DEFAULT_ALLOWED_ORIGINS


@dataclass(frozen=True)
class AppSettings:
    title: str
    version: str
    description: str
    project_root: Path
    app_state_db_path: Path  # compat alias of db_path
    db_path: Path
    legacy_dashboard_html: Path
    frontend_dist: Path
    learning_assets_dir: Path
    default_model_path: Path
    allowed_origins: tuple[str, ...]
    openapi_tags: tuple[dict[str, str], ...]


@lru_cache(maxsize=1)
def get_settings() -> AppSettings:
    project_root = Path(__file__).resolve().parents[4]
    db_path = get_db_path()
    legacy_dashboard_html = project_root / "src" / "risk_dashboard" / "api" / "dashboard.html"
    frontend_dist = project_root / "frontend" / "dist"
    learning_assets_dir = project_root / "data" / "learning_assets"
    default_model_path = project_root / "data" / "models" / "latest_model.joblib"
    return AppSettings(
        title="Risk Dashboard API",
        version="0.1.0",
        description="Neural-symbolic risk pipeline for Vietnamese equity market",
        project_root=project_root,
        app_state_db_path=db_path,
        db_path=db_path,
        legacy_dashboard_html=legacy_dashboard_html,
        frontend_dist=frontend_dist,
        learning_assets_dir=learning_assets_dir,
        default_model_path=default_model_path,
        allowed_origins=parse_allowed_origins(),
        openapi_tags=(
            {"name": "System", "description": "Health checks and system state"},
            {"name": "Dashboard", "description": "Chart data, live feed, money flow"},
            {"name": "Quant", "description": "EOD pipeline and scenario simulation"},
            {"name": "Chat", "description": "Multi-agent LLM chat"},
            {"name": "Financials", "description": "Financial statement analysis"},
            {"name": "Admin", "description": "Panel management"},
            {
                "name": "Trading Lab (Admin)",
                "description": "Sandbox LLM chiến lược — chỉ admin, không broker",
            },
            {"name": "Backtest", "description": "Buy-and-hold backtest danh mục VN (yfinance)"},
            {"name": "Watchlist", "description": "OHLCV cache & đồng bộ giá cho mã theo dõi"},
            {"name": "Learning", "description": "Learn Hub and onboarding surfaces"},
            {"name": "Goals", "description": "Life goals, gap-to-target planning and reminders"},
            {"name": "Pro Lab", "description": "Premium/internal research workspace separated from retail public mode"},
            {"name": "Content Ops (Admin)", "description": "Admin CMS, review flow, publishing and analytics for public-safe content"},
        ),
    )
