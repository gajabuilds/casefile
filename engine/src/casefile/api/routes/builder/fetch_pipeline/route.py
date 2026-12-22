"""GET /api/v1/pipelines/{pipeline_id}: the admin reads one KYC pipeline."""

from http import HTTPStatus
from typing import Annotated

from fastapi import APIRouter, Path

from casefile.api.routes.builder.fetch_pipeline.models import (
    FetchPipelineRequest,
    FetchPipelineResponse,
)
from casefile.store.repository.pipeline import get_pipeline

router = APIRouter(prefix="/api/v1", tags=["builder"])


@router.get(
    "/pipelines/{pipeline_id}",
    status_code=HTTPStatus.OK,
    summary="Fetch a KYC pipeline",
    description=(
        "Where the pipeline stands. While its status is researching, fetch it again every few "
        "seconds. When it is sources_ready, research holds what research found: the admin's "
        "intent, the KYC areas it needs, and official pages for each. When it is failed, "
        "errorCode says why."
    ),
    responses={HTTPStatus.NOT_FOUND.value: {"description": "No pipeline has this id"}},
)
async def fetch_pipeline(
    request: Annotated[FetchPipelineRequest, Path()],
) -> FetchPipelineResponse:
    """Return where the pipeline with this id stands."""
    pipeline = await get_pipeline(request.pipeline_id)
    return FetchPipelineResponse(
        pipeline_id=pipeline.pipeline_id,
        country=pipeline.country,
        customer=pipeline.customer,
        product=pipeline.product,
        instruction=pipeline.instruction,
        created_at=pipeline.created_at,
        status=pipeline.status,
        error_code=pipeline.error_code,
        research=pipeline.research,
    )
