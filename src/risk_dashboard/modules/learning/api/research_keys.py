from fastapi import APIRouter, Depends, HTTPException, Request, Response
from starlette.concurrency import run_in_threadpool

from risk_dashboard.modules.auth.application.dependencies import resolve_principal
from risk_dashboard.modules.auth.schemas.principal import AuthPrincipal
from risk_dashboard.modules.learning.research import credentials
from risk_dashboard.modules.learning.research.credentials import Provider

router = APIRouter(prefix="/research/keys", tags=["Research Hub"])


@router.get("")
def list_keys(response: Response, user: AuthPrincipal = Depends(resolve_principal)):
    response.headers["Cache-Control"] = "private, no-store"
    return credentials.status(user.account_id)


@router.put("/{provider}", status_code=204)
async def put_key(
    provider: Provider, request: Request, user: AuthPrincipal = Depends(resolve_principal)
):
    # Read a bounded body directly: validation errors must never echo a submitted secret.
    if request.headers.get("content-type", "").split(";")[0] != "application/octet-stream":
        raise HTTPException(415, "Định dạng yêu cầu không hợp lệ.")
    material = bytearray()
    async for chunk in request.stream():
        if len(material) + len(chunk) > 1024:
            raise HTTPException(413, "Khóa vượt giới hạn độ dài.")
        material.extend(chunk)
    await run_in_threadpool(credentials.save, user.account_id, provider, bytes(material))
    return Response(status_code=204, headers={"Cache-Control": "private, no-store"})


@router.delete("/{provider}", status_code=204)
def delete_key(provider: Provider, user: AuthPrincipal = Depends(resolve_principal)):
    credentials.remove(user.account_id, provider)
    return Response(status_code=204, headers={"Cache-Control": "private, no-store"})


@router.put("/active/{provider}", status_code=204)
def activate_provider(
    provider: credentials.Route, user: AuthPrincipal = Depends(resolve_principal)
):
    credentials.activate(user.account_id, provider)
    return Response(status_code=204, headers={"Cache-Control": "private, no-store"})
