from __future__ import annotations

import json
import logging
import os
import uuid

from fastapi import APIRouter, Depends, File, Form, HTTPException, Request, Response, UploadFile

from risk_dashboard.data.financials import import_financial_dataset
from risk_dashboard.engines.quant.financial_analysis import analyze_financial_dataset
from risk_dashboard.modules.auth.schemas.principal import AuthPrincipal
from risk_dashboard.modules.financials_product.application.upload_parser import (
    MAX_FINANCIAL_UPLOAD_BYTES,
    SUPPORTED_UPLOAD_EXTENSIONS,
    parse_uploaded_csv_dataset,
)
from risk_dashboard.modules.financials_product.application.upload_session import (
    _BCTC_ANON_COOKIE,
    _sign_bctc_anon_id,
    resolve_bctc_upload_principal,
)
from risk_dashboard.modules.financials_product.infrastructure.upload_ownership_repository import (
    UploadOwnershipRepository,
    validate_upload_path,
)

router = APIRouter(tags=["Financials"])


@router.get("/financials/upload/supported-types", tags=["Financials"])
def get_supported_types():
    return {
        "accept": [".pdf", ".xlsx", ".xls", ".csv", ".docx", ".png", ".jpg", ".jpeg"],
        "analysis_available": [".csv"],
        "analysis_deferred": [".pdf", ".xlsx", ".xls", ".docx", ".png", ".jpg", ".jpeg"],
    }


@router.post("/financials/upload", tags=["Financials"])
def upload_financials(
    request: Request,
    response: Response,
    ticker: str = Form(None),
    report_type: str = Form("auto"),
    period: str = Form(None),
    file: UploadFile = File(...),
    principal: AuthPrincipal = Depends(resolve_bctc_upload_principal),
):
    filename = file.filename or ""
    _, ext = os.path.splitext(filename.lower())
    if ext not in SUPPORTED_UPLOAD_EXTENSIONS:
        raise HTTPException(
            status_code=415,
            detail=f"Unsupported file type: {ext}. Supported types: {list(SUPPORTED_UPLOAD_EXTENSIONS.keys())}",
        )

    upload_id = f"bctc-{uuid.uuid4().hex}"
    uploads_dir = os.getenv("RISK_DASHBOARD_FINANCIAL_UPLOADS_DIR", "data/financial_uploads")
    os.makedirs(uploads_dir, exist_ok=True)
    file_path = os.path.join(uploads_dir, f"{upload_id}{ext}")
    bytes_written = 0
    try:
        with open(file_path, "wb") as f:
            while chunk := file.file.read(1024 * 1024):
                bytes_written += len(chunk)
                if bytes_written > MAX_FINANCIAL_UPLOAD_BYTES:
                    raise HTTPException(status_code=413, detail="File BCTC vượt quá giới hạn 20 MB.")
                f.write(chunk)
    except HTTPException:
        if os.path.exists(file_path):
            os.remove(file_path)
        raise

    metadata = {
        "upload_id": upload_id,
        "ticker": ticker.upper() if ticker else None,
        "report_type": report_type,
        "period": period,
        "filename": filename,
        "file_path": file_path,
        "status": "uploaded",
        "pipeline": SUPPORTED_UPLOAD_EXTENSIONS[ext],
        "account_id": principal.account_id,
    }
    with open(os.path.join(uploads_dir, f"{upload_id}.json"), "w", encoding="utf-8") as f:
        json.dump(metadata, f, ensure_ascii=False, indent=2)

    UploadOwnershipRepository().bind_upload(
        upload_id=upload_id,
        account_id=principal.account_id,
        filename=filename,
        upload_path=file_path,
    )
    if principal.is_anonymous:
        forwarded_proto = request.headers.get("X-Forwarded-Proto", "").split(",")[0].strip().lower()
        cookie_secure = (
            request.url.scheme == "https"
            or forwarded_proto == "https"
            or os.getenv("COOKIE_SECURE", "").strip().lower() in {"1", "true", "yes"}
        )
        response.set_cookie(
            key=_BCTC_ANON_COOKIE,
            value=_sign_bctc_anon_id(principal.account_id),
            httponly=True,
            samesite="lax",
            secure=cookie_secure,
        )
    return {
        "status": "uploaded",
        "ticker": ticker.upper() if ticker else None,
        "file_type": {"extension": ext, "pipeline": SUPPORTED_UPLOAD_EXTENSIONS[ext]},
        "upload_id": upload_id,
    }


@router.post("/financials/uploads/{upload_id}/analyze", tags=["Financials"])
def analyze_uploaded_file(
    upload_id: str,
    principal: AuthPrincipal = Depends(resolve_bctc_upload_principal),
):
    uploads_dir = os.getenv("RISK_DASHBOARD_FINANCIAL_UPLOADS_DIR", "data/financial_uploads")
    try:
        validate_upload_path(upload_id, uploads_dir)
    except PermissionError:
        raise HTTPException(status_code=400, detail="Invalid upload_id format")

    if not UploadOwnershipRepository().check_ownership(upload_id, principal.account_id):
        logging.getLogger("risk_dashboard.bctc").warning(
            "bctc.upload.ownership_denied",
            extra={"event": "bctc.upload.ownership_denied", "upload_id": upload_id, "account_id": principal.account_id},
        )
        raise HTTPException(status_code=404, detail="Upload session not found")

    metadata_path = os.path.join(uploads_dir, f"{upload_id}.json")
    if not os.path.exists(metadata_path):
        raise HTTPException(status_code=404, detail="Upload session not found")
    with open(metadata_path, "r", encoding="utf-8") as f:
        metadata = json.load(f)

    file_path = metadata.get("file_path")
    if not file_path or not os.path.exists(file_path):
        raise HTTPException(status_code=404, detail="Uploaded file not found")
    if os.path.splitext(file_path.lower())[1] != ".csv":
        raise HTTPException(
            status_code=501,
            detail="Pipeline trích xuất PDF/XLSX/DOCX/ảnh chưa được triển khai. Chưa import dữ liệu giả vào cache.",
        )

    dataset = parse_uploaded_csv_dataset(file_path, metadata_ticker=metadata.get("ticker"))
    if not principal.is_anonymous:
        import_financial_dataset(dataset)
    analysis = analyze_financial_dataset(dataset)
    metadata["status"] = "analyzed"
    with open(metadata_path, "w", encoding="utf-8") as f:
        json.dump(metadata, f, ensure_ascii=False, indent=2)

    public_metadata = {k: v for k, v in metadata.items() if k != "file_path"}
    return {
        "ok": True,
        "ticker": dataset.ticker,
        "periods": len(dataset.periods),
        "analysis": analysis.model_dump(mode="json"),
        "upload": public_metadata,
        "notes": [f"Successfully analyzed file. Saved {len(dataset.periods)} periods."],
    }

