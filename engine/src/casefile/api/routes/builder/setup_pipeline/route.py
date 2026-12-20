"""POST /api/v1/pipelines: the admin asks for a new KYC pipeline."""

from http import HTTPStatus

from fastapi import APIRouter

from casefile.api.routes.builder.setup_pipeline.models import (
    SetupPipelineRequest,
    SetupPipelineResponse,
)
from casefile.builder import main as builder

router = APIRouter(prefix="/api/v1", tags=["builder"])


@router.post(
    "/pipelines",
    status_code=HTTPStatus.CREATED,
    summary="Set up a KYC pipeline",
    responses={
        HTTPStatus.UNPROCESSABLE_ENTITY.value: {
            "description": "A field is missing or invalid, or the request is not about KYC"
        }
    },
)
async def setup_pipeline(request: SetupPipelineRequest) -> SetupPipelineResponse:
    """Hand the request to the builder and return the new pipeline's id."""
    pipeline_id = await builder.setup_pipeline(request)
    return SetupPipelineResponse(pipeline_id=pipeline_id)
