"""Tests for GET /api/v1/pipelines: every pipeline, newest first."""

from http import HTTPStatus

import pytest
from httpx import ASGITransport, AsyncClient, Response

from casefile.api.app import create_app
from casefile.errors import ErrorCode
from casefile.pipeline import NewPipeline
from casefile.store.repository.pipeline import create_pipeline, save_research_failure

pytestmark = pytest.mark.usefixtures("test_database")

SAUDI_PIPELINE = NewPipeline(
    country="SA",
    customer="individual",
    product="investment account",
    instruction="Onboard Saudi investors with identity checks.",
)

EMIRATI_PIPELINE = NewPipeline(
    country="AE",
    customer="individual",
    product="remittance",
    instruction="Let foreign workers send money home.",
)


async def list_pipelines() -> Response:
    transport = ASGITransport(app=create_app())
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        return await client.get("/api/v1/pipelines")


async def test_lists_every_pipeline_newest_first_with_where_it_stands() -> None:
    older = await create_pipeline(SAUDI_PIPELINE)
    newer = await create_pipeline(EMIRATI_PIPELINE)
    await save_research_failure(older.pipeline_id, ErrorCode.AI_UNAVAILABLE)

    response = await list_pipelines()

    assert response.status_code == HTTPStatus.OK
    assert response.json() == {
        "items": [
            {
                "pipelineId": newer.pipeline_id,
                "country": "AE",
                "customer": "individual",
                "product": "remittance",
                "createdAt": newer.created_at.isoformat().replace("+00:00", "Z"),
                "status": "researching",
                "errorCode": None,
                "approvedAt": None,
            },
            {
                "pipelineId": older.pipeline_id,
                "country": "SA",
                "customer": "individual",
                "product": "investment account",
                "createdAt": older.created_at.isoformat().replace("+00:00", "Z"),
                "status": "failed",
                "errorCode": "ai_unavailable",
                "approvedAt": None,
            },
        ]
    }


async def test_returns_an_empty_list_when_there_are_no_pipelines() -> None:
    response = await list_pipelines()

    assert response.status_code == HTTPStatus.OK
    assert response.json() == {"items": []}
