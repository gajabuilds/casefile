"""PATCH /api/v1/pipelines/{pipeline_id}/sources: the admin edits a pipeline's sources."""

from http import HTTPStatus

from fastapi import APIRouter

from casefile.api.routes.builder.update_sources.models import (
    UpdateSourcesRequest,
    UpdateSourcesResponse,
)
from casefile.builder import main as builder

router = APIRouter(prefix="/api/v1", tags=["builder"])


@router.patch(
    "/pipelines/{pipeline_id}/sources",
    status_code=HTTPStatus.OK,
    summary="Edit a pipeline's sources",
    description=(
        "While a pipeline's status is sources_ready, the admin keeps or removes the KYC areas "
        "and pages research found, adds pages by their https link, and rewrites the "
        "description. An area or page left out is removed. A page research found keeps its own "
        "title, reason and quote; a page the admin adds has origin admin and no quote yet. "
        "Adding an area isn't possible yet. Answers with the research as saved."
    ),
    responses={
        HTTPStatus.NOT_FOUND.value: {"description": "No pipeline has this id"},
        HTTPStatus.CONFLICT.value: {
            "description": "The pipeline's sources aren't waiting for review"
        },
        HTTPStatus.UNPROCESSABLE_ENTITY.value: {
            "description": (
                "A field is missing or invalid, an area isn't one research found, a link isn't "
                "an https address, or a page is listed twice in one area"
            )
        },
    },
)
async def update_sources(pipeline_id: str, request: UpdateSourcesRequest) -> UpdateSourcesResponse:
    """Hand the admin's edits to the builder, and return the research as saved."""
    research = await builder.update_sources(pipeline_id, request)
    return UpdateSourcesResponse.model_validate(research.model_dump())
