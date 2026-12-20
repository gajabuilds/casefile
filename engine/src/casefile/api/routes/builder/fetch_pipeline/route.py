"""GET /api/v1/pipelines/{pipeline_id}: the admin reads one KYC pipeline."""

from http import HTTPStatus
from typing import Annotated

from fastapi import APIRouter, Path

from casefile.api.routes.builder.fetch_pipeline.models import (
    FetchPipelineRequest,
    FetchPipelineResponse,
)

router = APIRouter(prefix="/api/v1", tags=["builder"])


@router.get("/pipelines/{pipeline_id}", status_code=HTTPStatus.OK, summary="Fetch a KYC pipeline")
async def fetch_pipeline(
    request: Annotated[FetchPipelineRequest, Path()],
) -> FetchPipelineResponse:
    """Return the pipeline with this id. A shell for now: every pipeline is still pending."""
    return FetchPipelineResponse(pipeline_id=request.pipeline_id, status="pending")
