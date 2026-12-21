"""POST /api/v1/pipelines: the admin asks for a new KYC pipeline."""

from http import HTTPStatus

from fastapi import APIRouter, BackgroundTasks

from casefile.api.routes.builder.setup_pipeline.models import (
    SetupPipelineRequest,
    SetupPipelineResponse,
)
from casefile.builder import main as builder

router = APIRouter(prefix="/api/v1", tags=["builder"])


@router.post(
    "/pipelines",
    status_code=HTTPStatus.ACCEPTED,
    summary="Set up a KYC pipeline",
    description=(
        "Checks at once that the request is about KYC. An accepted request is saved as a pipeline "
        "with status researching, and its research runs in the background: fetch the pipeline "
        "until its status is sources_ready or failed."
    ),
    responses={
        HTTPStatus.UNPROCESSABLE_ENTITY.value: {
            "description": "A field is missing or invalid, or the request is not about KYC"
        },
        HTTPStatus.BAD_GATEWAY.value: {
            "description": "The AI couldn't check the request, even after its retry"
        },
    },
)
async def setup_pipeline(
    request: SetupPipelineRequest,
    background_tasks: BackgroundTasks,
) -> SetupPipelineResponse:
    """Hand the request to the builder, and return the new pipeline, researching."""
    pipeline = await builder.setup_pipeline(request, background_tasks)
    return SetupPipelineResponse(pipeline_id=pipeline.pipeline_id, status=pipeline.status)
