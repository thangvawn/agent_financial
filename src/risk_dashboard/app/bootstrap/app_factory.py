from __future__ import annotations

import os
from pathlib import Path

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from dotenv import load_dotenv

from risk_dashboard.api.http_optimization import (
    CachedStaticFiles,
    PublicHardeningMiddleware,
    SSESafeGZipMiddleware,
)
from risk_dashboard.api.middleware import APIKeyMiddleware, RequestLoggingMiddleware
from risk_dashboard.app.bootstrap.lifecycle import on_startup
from risk_dashboard.app.config.settings import get_settings, parse_allowed_origins
from risk_dashboard.app.registry.registry import get_enabled_modules
from risk_dashboard.modules.news_intelligence.application.social_worker import (
    start_social_worker,
    stop_social_worker,
)
from risk_dashboard.platform.feature_flags.service import FeatureFlagService
from risk_dashboard.platform.security.rate_limit import RateLimitMiddleware

load_dotenv()


class LearningAssetStaticFiles(CachedStaticFiles):
    """Serve user assets first, then assets shipped with the frontend."""

    def __init__(self, *, directory: Path, bundled_directories: tuple[Path, ...]):
        super().__init__(directory=directory, cache_control="public, max-age=86400")
        # Keep Starlette's path traversal/symlink checks and HTTP Range handling.
        self.all_directories.extend(path for path in bundled_directories if path.is_dir())


def create_app() -> FastAPI:
    settings = get_settings()
    feature_flags = FeatureFlagService()

    enable_docs = os.getenv("ENABLE_API_DOCS", "1").strip().lower() not in {"0", "false", "no"}
    app = FastAPI(
        title=settings.title,
        version=settings.version,
        description=settings.description,
        docs_url="/docs" if enable_docs else None,
        redoc_url="/redoc" if enable_docs else None,
        openapi_url="/openapi.json" if enable_docs else None,
        openapi_tags=list(settings.openapi_tags),
    )
    app.add_middleware(PublicHardeningMiddleware)
    app.add_middleware(SSESafeGZipMiddleware, minimum_size=1000, compresslevel=5)
    app.add_middleware(RequestLoggingMiddleware)
    app.add_middleware(RateLimitMiddleware)
    app.add_middleware(APIKeyMiddleware)
    app.add_middleware(
        CORSMiddleware,
        allow_origins=list(parse_allowed_origins()),
        allow_credentials=True,
        allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
        allow_headers=["*"],
    )

    assets_dir = settings.frontend_dist / "assets"
    if assets_dir.is_dir():
        app.mount(
            "/assets",
            CachedStaticFiles(directory=assets_dir, cache_control="public, max-age=31536000, immutable"),
            name="frontend-assets",
        )
    office_ui = settings.frontend_dist / "trading-office"
    if office_ui.is_dir():
        office_assets = office_ui / "assets"
        if office_assets.is_dir():
            app.mount(
                "/trading-office/assets",
                CachedStaticFiles(directory=office_assets, cache_control="public, max-age=31536000, immutable"),
                name="trading-office-assets",
            )
        app.mount("/trading-office", StaticFiles(directory=office_ui, html=True), name="trading-office-ui")

    settings.learning_assets_dir.mkdir(parents=True, exist_ok=True)
    app.mount(
        "/learning-assets",
        LearningAssetStaticFiles(
            directory=settings.learning_assets_dir,
            bundled_directories=(
                settings.frontend_dist / "learning-assets",
                settings.project_root / "frontend" / "public" / "learning-assets",
            ),
        ),
        name="learning-assets",
    )

    app.router.on_startup.append(on_startup)
    for module in get_enabled_modules(feature_flags):
        if module.public_router is not None:
            app.include_router(module.public_router, prefix=module.public_mount_prefix)
        if module.pro_router is not None:
            app.include_router(module.pro_router, prefix=module.pro_mount_prefix)
        if module.admin_router is not None:
            app.include_router(module.admin_router, prefix=module.admin_mount_prefix)
        if module.id == "simulation_lab":
            from risk_dashboard.modules.pro_lab.application import quanta_worker
            app.router.on_startup.append(quanta_worker.start)
            app.router.on_shutdown.append(quanta_worker.stop)
        if module.id == "news_intelligence":
            app.router.on_startup.append(start_social_worker)
            app.router.on_shutdown.append(stop_social_worker)

    from risk_dashboard.modules.auth.api.billing_router import router as billing_router
    from risk_dashboard.modules.auth.api.user_rights import router as user_rights_router
    app.include_router(user_rights_router, prefix="/api/me")
    app.include_router(user_rights_router, prefix="/api/v1/public/me")
    app.include_router(billing_router, prefix="/api/me")
    app.include_router(billing_router, prefix="/api/v1/public/me")

    return app
