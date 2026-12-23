"""POST /api/v1/cases: a customer starts a case on an approved pipeline."""

from http import HTTPStatus

from fastapi import APIRouter

from casefile.api.routes.checker.start_case.models import StartCaseRequest, StartCaseResponse
from casefile.checker import main as checker

router = APIRouter(prefix="/api/v1", tags=["checker"])


@router.post(
    "/cases",
    status_code=HTTPStatus.CREATED,
    summary="Start a case",
    description=(
        "A customer starts going through an approved pipeline. customerGroups says which of the "
        "pipeline's kinds of customer they are, in the words its documents use in onlyFor, so "
        "they are asked only for the documents they can have. The case's status is collecting."
    ),
    responses={
        HTTPStatus.NOT_FOUND.value: {"description": "No pipeline has this id"},
        HTTPStatus.CONFLICT.value: {"description": "The pipeline isn't approved"},
        HTTPStatus.UNPROCESSABLE_ENTITY.value: {
            "description": "The pipeline has no such customers, or no document is for this one"
        },
    },
)
async def start_case(request: StartCaseRequest) -> StartCaseResponse:
    """Ask the checker to start the case, and return it."""
    case = await checker.start_case(request)
    return StartCaseResponse.from_case(case)
