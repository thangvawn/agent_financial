from datetime import date
from typing import Literal
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field

from risk_dashboard.modules.pro_lab.autoquant import campaigns, office_hypotheses
from .trading_office import report_snapshot
from risk_dashboard.modules.auth.application.dependencies import resolve_principal
from risk_dashboard.modules.auth.schemas.principal import AuthPrincipal
from risk_dashboard.modules.pro_lab.application import quanta_paper as paper
from risk_dashboard.modules.pro_lab.application import quanta_versions as versions

router = APIRouter(prefix="/simulation/workspace", tags=["Quanta workspace"])


class StrategyVersion(BaseModel):
    request_id: UUID
    base_version: UUID | None = None
    name: str = Field(min_length=1, max_length=100, pattern=r"\S")
    ticker: str = Field(pattern="^[A-Z][A-Z0-9]{2}$")
    code: str = Field(min_length=1, max_length=20000)


class Backtest(StrategyVersion):
    start: date
    end: date
    capital: float = Field(default=100_000_000, ge=1, le=1e13, allow_inf_nan=False)
    slippage_bps: float = Field(default=0, ge=0, le=1000, allow_inf_nan=False)


class Activation(BaseModel):
    request_id: UUID
    backtest_id: UUID
    capital: float = Field(default=100_000_000, ge=1, le=1e13, allow_inf_nan=False)


class Control(BaseModel):
    action: Literal["pause", "resume", "finish", "liquidate"]
    revision: int = Field(ge=0)


def call(func, *args):
    try:
        return func(*args)
    except campaigns.HoldoutConflict as exc:
        raise HTTPException(409, str(exc)) from exc
    except LookupError as exc:
        raise HTTPException(404, str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(422, str(exc)) from exc
    except RuntimeError as exc:
        raise HTTPException(503, str(exc)) from exc


@router.get("/library")
def library(p: AuthPrincipal = Depends(resolve_principal)):
    return versions.library(p.account_id)


@router.post("/versions")
def save_version(req: StrategyVersion, p: AuthPrincipal = Depends(resolve_principal)):
    return call(versions.save_version, p.account_id, req)


@router.post("/backtests")
def backtest(req: Backtest, p: AuthPrincipal = Depends(resolve_principal)):
    return call(versions.run_saved, p.account_id, req)


@router.get("/backtests/{test_id}")
def backtest_detail(test_id: UUID, p: AuthPrincipal = Depends(resolve_principal)):
    return call(versions.detail, p.account_id, str(test_id))


@router.post("/sessions")
def activate(req: Activation, p: AuthPrincipal = Depends(resolve_principal)):
    return call(paper.activate, p.account_id, req)


@router.get("/sessions")
def sessions(p: AuthPrincipal = Depends(resolve_principal)):
    return {"items": paper.sessions(p.account_id)}


@router.get("/sessions/{sid}")
def session(sid: UUID, p: AuthPrincipal = Depends(resolve_principal)):
    return call(paper.session, p.account_id, str(sid))


@router.post("/sessions/{sid}/control")
def control(sid: UUID, req: Control, p: AuthPrincipal = Depends(resolve_principal)):
    return call(paper.control, p.account_id, str(sid), req)


class ResearchPlan(BaseModel):
    risk_budget_pct: float = Field(default=0.75, ge=0.25, le=2, allow_inf_nan=False)
    generation: Literal["templates", "discovery", "office"] = "templates"
    idea_signature: str | None = Field(default=None, pattern=r"^[0-9a-f]{64}$")
    office_draft: UUID | None = None
    ticker: office_hypotheses.ResearchTicker
    start: date
    holdout_start: date
    end: date
    capital: float = Field(default=100_000_000, ge=1, le=1e13, allow_inf_nan=False)
    slippage_bps: float = Field(default=5, ge=0, le=1000, allow_inf_nan=False)


@router.post("/research/office-drafts")
async def prepare_office_draft(ref: office_hypotheses.SourceExcerpt, p: AuthPrincipal = Depends(resolve_principal)):
    snapshot = await report_snapshot(p, ref.session_id)
    try:
        return await office_hypotheses.prepare(p.account_id, ref, snapshot)
    except ValueError as exc:
        raise HTTPException(422, str(exc)) from exc
    except RuntimeError as exc:
        raise HTTPException(503, str(exc)) from exc


@router.get("/research/office-drafts/{draft_id}")
def office_draft(draft_id: UUID, p: AuthPrincipal = Depends(resolve_principal)):
    return call(office_hypotheses.get_draft, p.account_id, str(draft_id))


@router.post("/research/ideas")
def preview_research_ideas(req: ResearchPlan, p: AuthPrincipal = Depends(resolve_principal)):
    return call(campaigns.preview_ideas, req)


@router.post("/research")
def run_research(req: ResearchPlan, p: AuthPrincipal = Depends(resolve_principal)):
    return call(campaigns.run, p.account_id, req)


@router.get("/research")
def research_library(p: AuthPrincipal = Depends(resolve_principal)):
    return call(campaigns.library, p.account_id)


@router.get("/research/{study_id}")
def research_detail(study_id: UUID, p: AuthPrincipal = Depends(resolve_principal)):
    return call(campaigns.detail, p.account_id, str(study_id))


@router.delete("/research/{study_id}")
def delete_research(study_id: UUID, p: AuthPrincipal = Depends(resolve_principal)):
    return call(campaigns.remove, p.account_id, str(study_id))


@router.get("/research/{study_id}/inputs")
def research_inputs(study_id: UUID, p: AuthPrincipal = Depends(resolve_principal)):
    return call(campaigns.inputs, p.account_id, str(study_id))

@router.post("/research/{study_id}/replay/{test_id}")
def replay(study_id: UUID, test_id: UUID, p: AuthPrincipal = Depends(resolve_principal)):
    return call(campaigns.replay, p.account_id, str(study_id), str(test_id))
