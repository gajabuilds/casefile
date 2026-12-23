"""GET /api/v1/cases: the admin lists every customer's case."""

from http import HTTPStatus

from fastapi import APIRouter

from casefile.api.routes.checker.list_cases.models import CaseItem, ListCasesResponse
from casefile.store.repository.case import get_cases

router = APIRouter(prefix="/api/v1", tags=["checker"])


@router.get(
    "/cases",
    status_code=HTTPStatus.OK,
    summary="List cases",
    description=(
        "Every customer's case, newest first, with what it is for and where it stands. One that "
        "is in_review waits for the admin's decision. No pages: a demo has a handful of cases."
    ),
)
async def list_cases() -> ListCasesResponse:
    """Return every case, newest first."""
    summaries = await get_cases()
    items = [CaseItem(**summary.model_dump()) for summary in summaries]
    return ListCasesResponse(items=items)
