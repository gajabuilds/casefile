"""GET /api/v1/cases/{case_id}: the customer reads their case."""

from http import HTTPStatus
from typing import Annotated

from fastapi import APIRouter, Path

from casefile.api.routes.checker.fetch_case.models import FetchCaseRequest, FetchCaseResponse
from casefile.store.repository.case import get_case

router = APIRouter(prefix="/api/v1", tags=["checker"])


@router.get(
    "/cases/{case_id}",
    status_code=HTTPStatus.OK,
    summary="Fetch a case",
    description=(
        "Where a customer's case stands. The documents they are asked for are in the ruleSet of "
        "the pipeline it names: those for every customer, and those only for one of its "
        "customerGroups. documents has the newest upload of each one uploaded so far."
    ),
    responses={HTTPStatus.NOT_FOUND.value: {"description": "No case has this id"}},
)
async def fetch_case(request: Annotated[FetchCaseRequest, Path()]) -> FetchCaseResponse:
    """Return where the case with this id stands."""
    case = await get_case(request.case_id)
    return FetchCaseResponse.from_case(case)
