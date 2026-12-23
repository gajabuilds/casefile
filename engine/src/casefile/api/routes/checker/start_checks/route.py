"""POST /api/v1/cases/{case_id}/checks: the customer submits their documents to be checked."""

from http import HTTPStatus

from fastapi import APIRouter, BackgroundTasks

from casefile.api.routes.checker.start_checks.models import StartChecksResponse
from casefile.checker import main as checker

router = APIRouter(prefix="/api/v1", tags=["checker"])


@router.post(
    "/cases/{case_id}/checks",
    status_code=HTTPStatus.ACCEPTED,
    summary="Submit a case's documents",
    description=(
        "The customer submits their documents, once every one of them is confirmed. From then on "
        "no file can be replaced. The case becomes checking, and the facts its rules need are "
        "read from each document in the background: fetch the case until its status changes. "
        "Then it is in_review, and each document has its facts, each with its page and exact "
        "words, or not_found. If the reading doesn't finish, the case goes back to collecting, "
        "with errorCode saying why, and the customer submits again."
    ),
    responses={
        HTTPStatus.NOT_FOUND.value: {"description": "No case has this id"},
        HTTPStatus.CONFLICT.value: {
            "description": "A document isn't confirmed yet, or the case was already submitted"
        },
    },
)
async def start_checks(case_id: str, background_tasks: BackgroundTasks) -> StartChecksResponse:
    """Ask the checker to read the case's documents, and return the case being checked."""
    case = await checker.start_checks(case_id, background_tasks)
    return StartChecksResponse.from_case(case)
