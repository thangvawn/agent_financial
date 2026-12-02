from fastapi import APIRouter

from risk_dashboard.app.registry.module_definition import ModuleDefinition
from risk_dashboard.modules.pro_lab.api.public import router as base_public_router
from risk_dashboard.modules.pro_lab.api.pro import router as pro_router
from risk_dashboard.modules.pro_lab.api.admin import router as admin_router
from risk_dashboard.modules.pro_lab.api.ai import router as ai_router
from risk_dashboard.modules.pro_lab.api.agent_router import router as agent_router

from risk_dashboard.modules.pro_lab.api.quanta_workspace import router as quanta_router

from risk_dashboard.modules.pro_lab.api.trading_office import router as office_router

public_router = APIRouter()
public_router.include_router(office_router)
public_router.include_router(quanta_router)
public_router.include_router(base_public_router)
public_router.include_router(agent_router, prefix="/simulation/agent")
public_router.include_router(agent_router, prefix="/api/v1/public/simulation/agent")
public_router.include_router(agent_router, prefix="/api/v1/simulation/agent")

_combined_pro_router = APIRouter()
_combined_pro_router.include_router(pro_router)
_combined_pro_router.include_router(ai_router)
_combined_pro_router.include_router(agent_router, prefix="/simulation/agent")

# Phase 4: registered slug is simulation_lab; package folder remains pro_lab (HTTP /pro-lab kept for FE).
module = ModuleDefinition(
    id="simulation_lab",
    slug="simulation_lab",
    enabled_by_default=True,
    feature_flags=(
        "module.simulation_lab.enabled",
        "module.pro_lab.enabled",  # backward-compatible flag
        "module.simulation_lab.multi_agent.enabled",
    ),
    permission_scopes=(
        "public:simulation_lab:read",
        "pro:simulation_lab:use",
        "admin:simulation_lab:manage",
        "public:pro_lab:read",
        "pro:pro_lab:use",
        "admin:pro_lab:manage",
        "pro_lab:strategy:read",
        "pro_lab:experiment:read",
        "pro_lab:run:read",
        "pro_lab:trade_detail:read",
        "pro_lab:run:propose",
        "pro_lab:run:execute",
    ),
    public_router=public_router,
    public_mount_prefix="/api/v1/public",
    pro_router=_combined_pro_router,
    admin_router=admin_router,
    admin_mount_prefix="/admin",
)

