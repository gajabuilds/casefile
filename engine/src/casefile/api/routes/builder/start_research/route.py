"""POST /api/v1/pipelines/{pipeline_id}/research: the admin researches a pipeline again."""

from http import HTTPStatus

from fastapi import APIRouter, BackgroundTasks

from casefile.api.routes.builder.start_research.models import (
    StartResearchRequest,
    StartResearchResponse,
)
from casefile.builder import main as builder

router = APIRouter(prefix="/api/v1", tags=["builder"])


@router.post(
    "/pipelines/{pipeline_id}/research",
    status_code=HTTPStatus.ACCEPTED,
    summary="Research a pipeline again",
    description=(
        "Researches a pipeline whose research has finished or failed, under the same id. With "
        "the words it was saved with (Try again), research runs again. With changed words (Edit "
        "request), step 1 checks them first: rejected words change nothing. The old research is "
        "replaced: fetch the pipeline until its status is sources_ready or failed."
    ),
    responses={
        HTTPStatus.NOT_FOUND.value: {"description": "No pipeline has this id"},
        HTTPStatus.CONFLICT.value: {"description": "The pipeline's research is still running"},
        HTTPStatus.UNPROCESSABLE_ENTITY.value: {
            "description": "A field is missing or invalid, or the changed request is not about KYC"
        },
        HTTPStatus.BAD_GATEWAY.value: {
            "description": "The AI couldn't check the changed request, even after its retry"
        },
    },
)
async def start_research(
    pipeline_id: str,
    request: StartResearchRequest,
    background_tasks: BackgroundTasks,
) -> StartResearchResponse:
    """Hand the request to the builder, and return the pipeline, researching again."""
    pipeline = await builder.start_research(pipeline_id, request, background_tasks)
    return StartResearchResponse(pipeline_id=pipeline.pipeline_id, status=pipeline.status)
