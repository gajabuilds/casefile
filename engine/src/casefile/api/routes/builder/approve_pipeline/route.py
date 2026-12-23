"""POST /api/v1/pipelines/{pipeline_id}/approval: the admin approves a pipeline."""

from http import HTTPStatus

from fastapi import APIRouter

from casefile.api.routes.builder.approve_pipeline.models import ApprovePipelineResponse
from casefile.builder import main as builder

router = APIRouter(prefix="/api/v1", tags=["builder"])


@router.post(
    "/pipelines/{pipeline_id}/approval",
    status_code=HTTPStatus.CREATED,
    summary="Approve a pipeline",
    description=(
        "The admin approves the drafted rules as they stand after their edits. The pipeline's "
        "status becomes approved, with approvedAt set, and from then on it can't be edited or "
        "researched again: to change a rule, set up a new pipeline. It needs at least one rule."
    ),
    responses={
        HTTPStatus.NOT_FOUND.value: {"description": "No pipeline has this id"},
        HTTPStatus.CONFLICT.value: {
            "description": "The pipeline's rules aren't waiting for approval, or are approved"
        },
        HTTPStatus.UNPROCESSABLE_ENTITY.value: {"description": "The pipeline has no rule"},
    },
)
async def approve_pipeline(pipeline_id: str) -> ApprovePipelineResponse:
    """Ask the builder to approve the pipeline, and return it approved."""
    pipeline = await builder.approve_pipeline(pipeline_id)
    return ApprovePipelineResponse.from_pipeline(pipeline)
