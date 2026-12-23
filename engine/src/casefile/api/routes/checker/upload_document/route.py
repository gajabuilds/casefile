"""POST /api/v1/cases/{case_id}/documents: the customer uploads a document."""

from http import HTTPStatus
from typing import Annotated

from fastapi import APIRouter, BackgroundTasks, Form

from casefile.api.routes.checker.upload_document.models import (
    UploadDocumentRequest,
    UploadDocumentResponse,
)
from casefile.checker import main as checker
from casefile.config import settings

router = APIRouter(prefix="/api/v1", tags=["checker"])


@router.post(
    "/cases/{case_id}/documents",
    status_code=HTTPStatus.ACCEPTED,
    summary="Upload a document",
    description=(
        "A customer uploads the file for one of the documents their case asks for, named by its "
        "type. Uploading the same type again replaces it. The file is a PDF of at most "
        f"{settings.upload_max_megabytes} MB and {settings.upload_max_pages} pages, with no "
        f"password, or a JPG or PNG of at most {settings.photo_max_megabytes} MB. A file is "
        "judged by its content, not its name. When it is refused, detail says why, in words the "
        "customer can read. An accepted file is then checked in the background: is it the "
        "document asked for, whole and readable? Fetch the case until the document's status is "
        "no longer checking. Once the case is submitted, only a document with canReplace can be "
        "replaced: one the rules found something to fix on."
    ),
    responses={
        HTTPStatus.NOT_FOUND.value: {"description": "No case has this id"},
        HTTPStatus.CONFLICT.value: {
            "description": "The case was submitted, and this document has nothing to fix"
        },
        HTTPStatus.UNPROCESSABLE_ENTITY.value: {
            "description": "The file isn't one we accept, or this customer isn't asked for it"
        },
    },
)
async def upload_document(
    case_id: str,
    request: Annotated[UploadDocumentRequest, Form(media_type="multipart/form-data")],
    background_tasks: BackgroundTasks,
) -> UploadDocumentResponse:
    """Ask the checker to save the file and start checking it, and return the upload."""
    document = await checker.upload_document(case_id, request, background_tasks)
    # It was accepted a moment ago, so another file still is.
    return UploadDocumentResponse.from_document(document, can_replace=True)
