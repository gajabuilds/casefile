"""GET /api/v1/cases/{case_id}/findings: the admin reads what the rules found on a case."""

from http import HTTPStatus

from fastapi import APIRouter

from casefile.api.routes.checker.list_findings.models import ListFindingsResponse
from casefile.store.repository.case import get_case

router = APIRouter(prefix="/api/v1", tags=["checker"])


@router.get(
    "/cases/{case_id}/findings",
    status_code=HTTPStatus.OK,
    summary="List a case's findings",
    description=(
        "For the admin: what every rule found the last time the case was checked, each with the "
        "document, page and exact words it is based on, and the decision once there is one. "
        "Fetching the case, as the customer does, gives only what they can fix."
    ),
    responses={HTTPStatus.NOT_FOUND.value: {"description": "No case has this id"}},
)
async def list_findings(case_id: str) -> ListFindingsResponse:
    """Return every finding of the case with this id."""
    case = await get_case(case_id)
    return ListFindingsResponse.from_case(case)
