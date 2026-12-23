"""POST /api/v1/cases/{case_id}/documents: the customer uploads a document."""

from http import HTTPStatus
from typing import Annotated

from fastapi import APIRouter, Form

from casefile.api.routes.checker.upload_document.models import (
    UploadDocumentRequest,
    UploadDocumentResponse,
)
from casefile.checker import main as checker
from casefile.config import settings

router = APIRouter(prefix="/api/v1", tags=["checker"])


@router.post(
    "/cases/{case_id}/documents",
    status_code=HTTPStatus.CREATED,
    summary="Upload a document",
    description=(
        "A customer uploads the file for one of the documents their case asks for, named by its "
        "type. Uploading the same type again replaces it. The file is a PDF, JPG or PNG of at "
        f"most {settings.upload_max_megabytes} MB, and a PDF has at most "
        f"{settings.upload_max_pages} pages and no password. A file is judged by its content, "
        "not its name. When it is refused, detail says why, in words the customer can read."
    ),
    responses={
        HTTPStatus.NOT_FOUND.value: {"description": "No case has this id"},
        HTTPStatus.UNPROCESSABLE_ENTITY.value: {
            "description": "The file isn't one we accept, or this customer isn't asked for it"
        },
    },
)
async def upload_document(
    case_id: str,
    request: Annotated[UploadDocumentRequest, Form(media_type="multipart/form-data")],
) -> UploadDocumentResponse:
    """Ask the checker to check and save the file, and return the upload."""
    document = await checker.upload_document(case_id, request)
    return UploadDocumentResponse.from_document(document)
