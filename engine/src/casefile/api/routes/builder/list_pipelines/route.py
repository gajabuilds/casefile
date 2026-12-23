"""GET /api/v1/pipelines: the admin lists every KYC pipeline."""

from http import HTTPStatus

from fastapi import APIRouter

from casefile.api.routes.builder.list_pipelines.models import ListPipelinesResponse, PipelineItem
from casefile.store.repository.pipeline import get_pipelines

router = APIRouter(prefix="/api/v1", tags=["builder"])


@router.get(
    "/pipelines",
    status_code=HTTPStatus.OK,
    summary="List KYC pipelines",
    description=(
        "Every pipeline, newest first, with what was asked for and where it stands. Fetch one "
        "by its id for what its research found. No pages: a demo has a handful of pipelines."
    ),
)
async def list_pipelines() -> ListPipelinesResponse:
    """Return every pipeline, newest first."""
    pipelines = await get_pipelines()
    items: list[PipelineItem] = []

    for pipeline in pipelines:
        item = PipelineItem(
            pipeline_id=pipeline.pipeline_id,
            country=pipeline.country,
            customer=pipeline.customer,
            product=pipeline.product,
            created_at=pipeline.created_at,
            status=pipeline.status,
            error_code=pipeline.error_code,
            approved_at=pipeline.approved_at,
        )
        items.append(item)

    return ListPipelinesResponse(items=items)
