"""Tests for GET /api/v1/pipelines/{pipeline_id}: fetching one pipeline."""

from http import HTTPStatus

from httpx import ASGITransport, AsyncClient, Response

from casefile.api.app import create_app

PIPELINE_ID = "pip_129e02e7e16e41e38f56b73bc7b05a81"


async def get_pipeline(pipeline_id: str) -> Response:
    transport = ASGITransport(app=create_app())
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        return await client.get(f"/api/v1/pipelines/{pipeline_id}")


async def test_returns_the_pipeline_asked_for() -> None:
    response = await get_pipeline(PIPELINE_ID)

    assert response.status_code == HTTPStatus.OK
    assert response.json() == {"pipelineId": PIPELINE_ID, "status": "pending"}
