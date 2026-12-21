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
        },
        HTTPStatus.BAD_GATEWAY.value: {
            "description": (
                "The AI's research was still incomplete after one retry, or the web search failed"
            )
        },
    },
)
async def setup_pipeline(request: SetupPipelineRequest) -> SetupPipelineResponse:
    """Hand the request to the builder and return the new pipeline's id."""
    result = await builder.setup_pipeline(request)
    return SetupPipelineResponse(pipeline_id=result.pipeline_id)
