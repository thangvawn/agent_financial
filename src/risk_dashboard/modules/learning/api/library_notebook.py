"""FastAPI routes for NotebookLM bridge, PDF full-text search, and page AI assist."""

from __future__ import annotations

from fastapi import APIRouter, Depends, Query
from fastapi.responses import Response

from risk_dashboard.modules.auth.application.dependencies import AuthPrincipal, resolve_principal
from risk_dashboard.modules.learning.application.book_assist_service import assist_on_page
from risk_dashboard.modules.learning.infrastructure.library_notebook import LibraryNotebookStore
from risk_dashboard.modules.learning.infrastructure.library_pdf_text import export_full_markdown
from risk_dashboard.modules.learning.schemas.library_notebook import (
    BookAssistRequest,
    NotebookLmPatch,
)

router = APIRouter()


def _store() -> LibraryNotebookStore:
    return LibraryNotebookStore()


@router.get("/notebooklm-map")
def list_notebooklm_links(principal: AuthPrincipal = Depends(resolve_principal)):
    """Return mapping of item_id -> NotebookLM URL for shelf card badges."""
    return {"links": _store().list_notebooklm_map(principal.account_id)}


@router.get("/items/{item_id}/notebooklm")
def get_item_notebooklm(item_id: str, principal: AuthPrincipal = Depends(resolve_principal)):
    """Get bound Google NotebookLM URL for one shelf item."""
    return _store().get_notebooklm(principal.account_id, item_id)


@router.put("/items/{item_id}/notebooklm")
def update_item_notebooklm(
    item_id: str,
    req: NotebookLmPatch,
    principal: AuthPrincipal = Depends(resolve_principal),
):
    """Save or clear the Google NotebookLM notebook URL linked to one shelf item."""
    return _store().set_notebooklm(principal.account_id, item_id, req.notebooklm_url)


@router.get("/items/{item_id}/search")
def search_item_pages(
    item_id: str,
    q: str = Query(..., min_length=1, max_length=120),
    principal: AuthPrincipal = Depends(resolve_principal),
):
    """Zero-cost full-text search inside indexed PDF pages of a library document."""
    return _store().search_pages(principal.account_id, item_id, q)


@router.get("/items/{item_id}/excerpt")
def export_item_excerpt(
    item_id: str,
    page: int = Query(default=1, ge=1, le=10000),
    span: int = Query(default=5, ge=1, le=9),
    principal: AuthPrincipal = Depends(resolve_principal),
):
    """Export clean Markdown excerpt around the active page to paste into Google NotebookLM."""
    window = _store().get_window_text(principal.account_id, item_id, page=page, span=span)
    return {
        "item_id": item_id,
        "title": window["item"].get("title", ""),
        "start_page": window["start_page"],
        "end_page": window["end_page"],
        "total_pages": window["total_pages"],
        "markdown": window["markdown"],
    }


@router.get("/items/{item_id}/export.md")
def export_item_markdown(item_id: str, principal: AuthPrincipal = Depends(resolve_principal)):
    """Download clean Markdown text of the entire document for direct NotebookLM upload."""
    filename, content = export_full_markdown(_store(), principal.account_id, item_id)
    return Response(
        content=content,
        media_type="text/markdown; charset=utf-8",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@router.post("/items/{item_id}/assist")
async def assist_item_page(
    item_id: str,
    req: BookAssistRequest,
    principal: AuthPrincipal = Depends(resolve_principal),
):
    """Run windowed AI study synthesis (with SQLite cache and local fallback)."""
    return await assist_on_page(principal.account_id, item_id, req)
