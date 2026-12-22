"""POST /api/v1/pipelines/{pipeline_id}/sources: the admin confirms a pipeline's sources."""

from http import HTTPStatus

from fastapi import APIRouter

from casefile.api.routes.builder.confirm_sources.models import ConfirmSourcesResponse
from casefile.builder import main as builder

router = APIRouter(prefix="/api/v1", tags=["builder"])


@router.post(
    "/pipelines/{pipeline_id}/sources",
    status_code=HTTPStatus.CREATED,
    summary="Confirm a pipeline's sources",
    description=(
        "The admin confirms the KYC areas and pages as they stand after their review. Every area "
        "needs at least one page: add one to an area research found none for, or remove the "
        "area, first. The pipeline's status becomes sources_confirmed, and its sources can't "
        "be edited after."
    ),
    responses={
        HTTPStatus.NOT_FOUND.value: {"description": "No pipeline has this id"},
        HTTPStatus.CONFLICT.value: {
            "description": "The pipeline's sources aren't waiting for review"
        },
        HTTPStatus.UNPROCESSABLE_ENTITY.value: {"description": "An area has no page"},
    },
)
async def confirm_sources(pipeline_id: str) -> ConfirmSourcesResponse:
    """Ask the builder to confirm the sources, and return the pipeline with them confirmed."""
    pipeline = await builder.confirm_sources(pipeline_id)
    return ConfirmSourcesResponse.from_pipeline(pipeline)
