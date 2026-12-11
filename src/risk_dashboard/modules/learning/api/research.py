"""Private research library. HTTP requests enqueue work; only the worker calls AI/TeX."""

from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Query, Request, Response
from pydantic import BaseModel, Field
from starlette.concurrency import run_in_threadpool

from risk_dashboard.modules.auth.application.dependencies import resolve_principal
from risk_dashboard.modules.auth.schemas.principal import AuthPrincipal
from risk_dashboard.modules.learning.research import sources, store
from risk_dashboard.modules.learning.research.catalog import selected_paper
from risk_dashboard.modules.learning.research.credentials import Route
from risk_dashboard.modules.learning.research.settings import MAX_BYTES

router = APIRouter(prefix="/research/papers", tags=["Research Hub"])
Lang = Literal["vi", "en", "fr"]


class TranslationOptions(BaseModel):
    language: Lang = "vi"
    provider: Route | None = None


class ImportPaper(TranslationOptions):
    source: str = Field(min_length=1, max_length=600)


@router.get("/catalog/{catalog_id}")
def catalog_selection(catalog_id: str, user: AuthPrincipal = Depends(resolve_principal)):
    return selected_paper(catalog_id)


@router.post("/catalog/{catalog_id}", status_code=202)
def translate_catalog_paper(
    catalog_id: str, req: TranslationOptions, user: AuthPrincipal = Depends(resolve_principal)
):
    paper = selected_paper(catalog_id)
    if not paper["translation_source"]:
        raise HTTPException(422, "Nguồn này cần bản PDF bạn được phép sử dụng.")
    source = paper["job_source"]
    return store.create(
        user.account_id, source, paper["title"], req.language, provider=req.provider, catalog=paper
    )


@router.get("")
def papers(response: Response, user: AuthPrincipal = Depends(resolve_principal)):
    response.headers["Cache-Control"] = "private, no-store"
    return store.list_papers(user.account_id)


@router.post("/import", status_code=202)
def import_paper(req: ImportPaper, user: AuthPrincipal = Depends(resolve_principal)):
    try:
        source = sources.normalize(req.source)
    except ValueError as exc:
        raise HTTPException(422, str(exc)) from exc
    return store.create(user.account_id, source, source, req.language, provider=req.provider)


@router.post("/upload", status_code=202)
async def upload(
    request: Request,
    title: str = Query(min_length=1, max_length=240),
    language: Lang = "vi",
    provider: Route | None = None,
    catalog_id: str | None = Query(default=None, max_length=240),
    user: AuthPrincipal = Depends(resolve_principal),
):
    if request.headers.get("content-type", "").split(";")[0] != "application/pdf":
        raise HTTPException(415, "Hãy chọn tệp PDF.")
    paper = await run_in_threadpool(selected_paper, catalog_id) if catalog_id else None
    data = bytearray()
    async for chunk in request.stream():
        if len(data) + len(chunk) > MAX_BYTES:
            raise HTTPException(413, "Mỗi PDF tối đa 16 MB.")
        data.extend(chunk)
    if not data.startswith(b"%PDF-"):
        raise HTTPException(422, "Nội dung tệp không phải PDF.")
    return await run_in_threadpool(
        store.create,
        user.account_id,
        "upload",
        title.strip() or "Paper",
        language,
        bytes(data),
        provider,
        catalog=paper,
    )


@router.get("/{pid}")
def detail(pid: str, response: Response, user: AuthPrincipal = Depends(resolve_principal)):
    response.headers["Cache-Control"] = "private, no-store"
    return store.get(user.account_id, pid)


@router.post("/{pid}/{operation}")
def change(
    pid: str,
    operation: Literal["retry", "cancel"],
    user: AuthPrincipal = Depends(resolve_principal),
):
    return store.action(user.account_id, pid, operation)


@router.delete("/{pid}", status_code=204)
def delete(pid: str, user: AuthPrincipal = Depends(resolve_principal)):
    store.action(user.account_id, pid, "delete")
    return Response(status_code=204)


@router.get("/{pid}/files/{version}.pdf")
def read(
    pid: str,
    version: Literal["original", "translated"],
    download: bool = False,
    user: AuthPrincipal = Depends(resolve_principal),
):
    disposition = "attachment" if download else "inline"
    return Response(
        store.file(user.account_id, pid, version == "translated"),
        media_type="application/pdf",
        headers={
            "Cache-Control": "private, no-store",
            "X-Content-Type-Options": "nosniff",
            "Content-Disposition": f'{disposition}; filename="{version}.pdf"',
        },
    )
