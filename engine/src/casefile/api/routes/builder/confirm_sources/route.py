"""POST /api/v1/pipelines/{pipeline_id}/sources: the admin confirms a pipeline's sources."""

from http import HTTPStatus

from fastapi import APIRouter, BackgroundTasks

from casefile.api.routes.builder.confirm_sources.models import ConfirmSourcesResponse
from casefile.builder import main as builder

router = APIRouter(prefix="/api/v1", tags=["builder"])


@router.post(
    "/pipelines/{pipeline_id}/sources",
    status_code=HTTPStatus.ACCEPTED,
    summary="Confirm a pipeline's sources",
    description=(
        "The admin confirms the KYC areas and pages as they stand after their review. Every area "
        "needs at least one page: add one to an area research found none for, or remove the "
        "area, first. The pipeline's status becomes saving_pages, and a copy of each page is "
        "saved in the background: fetch the pipeline until its status changes. Each page's "
        "status becomes saved, or blocked with its problem. When every page is saved, the "
        "status becomes extracting, and each area's requirements are listed from its saved "
        "pages, each with the page's own words as its quote, then checked as a whole: each "
        "area gets notes for the admin to settle, such as a gap, a conflict or a requirement "
        "that isn't for this request, and research gets notes for anything asked for that no "
        "area covers. Then it becomes drafting, and the rules are drafted from the requirements: "
        "it ends at draft, or at requirements_ready when drafting didn't finish. When the pages "
        "or the requirements don't finish, the sources go back to sources_ready, for the admin "
        "to remove or replace the blocked pages and confirm again; errorCode is set when saving "
        "or listing didn't finish. Pages already saved aren't read again."
    ),
    responses={
        HTTPStatus.NOT_FOUND.value: {"description": "No pipeline has this id"},
        HTTPStatus.CONFLICT.value: {
            "description": "The pipeline's sources aren't waiting for review"
        },
        HTTPStatus.UNPROCESSABLE_ENTITY.value: {"description": "An area has no page"},
    },
)
async def confirm_sources(
    pipeline_id: str, background_tasks: BackgroundTasks
) -> ConfirmSourcesResponse:
    """Ask the builder to confirm the sources, and return the pipeline saving its pages."""
    pipeline = await builder.confirm_sources(pipeline_id, background_tasks)
    return ConfirmSourcesResponse.from_pipeline(pipeline)
