"""POST /api/v1/pipelines: the admin asks for a new KYC pipeline."""

from http import HTTPStatus
from uuid import uuid4

from fastapi import APIRouter

from casefile.api.routes.builder.setup_pipeline.models import (
    SetupPipelineRequest,
    SetupPipelineResponse,
)

router = APIRouter(prefix="/api/v1", tags=["builder"])


@router.post(
    "/pipelines",
    status_code=HTTPStatus.CREATED,
    summary="Set up a KYC pipeline",
    responses={
        HTTPStatus.UNPROCESSABLE_ENTITY.value: {"description": "A field is missing or invalid"}
    },
)
async def setup_pipeline(request: SetupPipelineRequest) -> SetupPipelineResponse:
    """Accept a valid request and give the new pipeline its id."""
    del request  # Not used yet: the next block of the flow reads it.
    return SetupPipelineResponse(pipeline_id=f"pip_{uuid4().hex}")
