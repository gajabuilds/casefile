"""Tests for GET /api/v1/pipelines/{pipeline_id}: where one pipeline stands."""

from http import HTTPStatus

import pytest
from httpx import ASGITransport, AsyncClient, Response

from casefile.api.app import create_app
from casefile.errors import ErrorCode
from casefile.pipeline import NewPipeline, Pipeline
from casefile.store.repository.pipeline import (
    create_pipeline,
    save_research,
    save_research_failure,
)
from tests.factories import make_research

pytestmark = pytest.mark.usefixtures("test_database")

NEW_PIPELINE = NewPipeline(
    country="SA",
    customer="individual",
    product="investment account",
    instruction="Onboard Saudi investors with identity checks.",
)


async def get_pipeline(pipeline_id: str) -> Response:
    transport = ASGITransport(app=create_app())
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        return await client.get(f"/api/v1/pipelines/{pipeline_id}")


async def test_returns_a_new_pipeline_as_researching_with_what_was_asked_for() -> None:
    pipeline: Pipeline = await create_pipeline(NEW_PIPELINE)

    response = await get_pipeline(pipeline.pipeline_id)

    assert response.status_code == HTTPStatus.OK
    assert response.json() == {
        "pipelineId": pipeline.pipeline_id,
        "country": NEW_PIPELINE.country,
        "customer": NEW_PIPELINE.customer,
        "product": NEW_PIPELINE.product,
        "instruction": NEW_PIPELINE.instruction,
        "createdAt": pipeline.created_at.isoformat().replace("+00:00", "Z"),
        "status": "researching",
        "errorCode": None,
        "research": None,
        "ruleSet": None,
        "approvedAt": None,
    }


async def test_returns_what_research_found_when_the_sources_are_ready() -> None:
    pipeline = await create_pipeline(NEW_PIPELINE)
    research = make_research()
    await save_research(pipeline.pipeline_id, research)

    response = await get_pipeline(pipeline.pipeline_id)

    assert response.json()["status"] == "sources_ready"
    assert response.json()["research"] == research.model_dump(mode="json")


async def test_returns_the_error_code_when_research_failed() -> None:
    pipeline = await create_pipeline(NEW_PIPELINE)
    await save_research_failure(pipeline.pipeline_id, ErrorCode.SEARCH_UNAVAILABLE)

    response = await get_pipeline(pipeline.pipeline_id)

    assert response.json()["status"] == "failed"
    assert response.json()["errorCode"] == "search_unavailable"
    assert response.json()["research"] is None


async def test_returns_404_when_no_pipeline_has_the_id() -> None:
    response = await get_pipeline("pip_missing")

    assert response.status_code == HTTPStatus.NOT_FOUND
