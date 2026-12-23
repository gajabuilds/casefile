"""POST /api/v1/cases/{case_id}/decision: the admin approves or rejects a case."""

from http import HTTPStatus

from fastapi import APIRouter

from casefile.api.routes.checker.decide_case.models import DecideCaseRequest, DecideCaseResponse
from casefile.checker import main as checker

router = APIRouter(prefix="/api/v1", tags=["checker"])


@router.post(
    "/cases/{case_id}/decision",
    status_code=HTTPStatus.CREATED,
    summary="Decide a case",
    description=(
        "The admin approves or rejects a case that is in_review, and says why. The case's status "
        "becomes the outcome, for good: a case is decided once. The reason is only for the admin."
    ),
    responses={
        HTTPStatus.NOT_FOUND.value: {"description": "No case has this id"},
        HTTPStatus.CONFLICT.value: {
            "description": "The case isn't in review, or was already decided"
        },
    },
)
async def decide_case(case_id: str, request: DecideCaseRequest) -> DecideCaseResponse:
    """Ask the checker to save the decision, and return it."""
    decision = await checker.decide_case(case_id, request)
    return DecideCaseResponse.from_decision(decision)
