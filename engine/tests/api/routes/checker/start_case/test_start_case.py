"""Tests for POST /api/v1/cases: a customer starts a case."""

from http import HTTPStatus

import pytest
from httpx import ASGITransport, AsyncClient, Response

from casefile.api.app import create_app
from casefile.store.repository.case import get_case
from tests.factories import PASSPORT
from tests.saved_pipelines import (
    GROUPED_DOCUMENTS,
    save_approved_pipeline,
    save_drafted_pipeline,
)

pytestmark = pytest.mark.usefixtures("test_database")


async def post_case(body: dict[str, object]) -> Response:
    """Start a case with this body."""
    transport = ASGITransport(app=create_app())
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        return await client.post("/api/v1/cases", json=body)


async def test_returns_201_with_the_new_case_collecting_documents() -> None:
    pipeline = await save_approved_pipeline(GROUPED_DOCUMENTS)

    response = await post_case(
        {"pipelineId": pipeline.pipeline_id, "customerGroups": ["Foreign residents"]}
    )

    body = response.json()
    saved = await get_case(body["caseId"])
    assert response.status_code == HTTPStatus.CREATED
    assert body["pipelineId"] == pipeline.pipeline_id
    assert body["customerGroups"] == ["Foreign residents"]
    assert body["status"] == "collecting"
    assert saved.customer_groups == ["Foreign residents"]


async def test_returns_422_when_the_pipeline_has_no_such_customers() -> None:
    pipeline = await save_approved_pipeline(GROUPED_DOCUMENTS)

    response = await post_case({"pipelineId": pipeline.pipeline_id, "customerGroups": ["Tourists"]})

    assert response.status_code == HTTPStatus.UNPROCESSABLE_ENTITY
    assert response.json()["detail"] == "this pipeline has no customers called Tourists"


async def test_returns_422_when_the_body_has_an_unknown_field() -> None:
    pipeline = await save_approved_pipeline([PASSPORT])

    response = await post_case(
        {"pipelineId": pipeline.pipeline_id, "customerGroups": [], "status": "approved"}
    )

    assert response.status_code == HTTPStatus.UNPROCESSABLE_ENTITY


async def test_returns_409_when_the_pipeline_is_not_approved() -> None:
    pipeline = await save_drafted_pipeline([PASSPORT])

    response = await post_case({"pipelineId": pipeline.pipeline_id, "customerGroups": []})

    assert response.status_code == HTTPStatus.CONFLICT


async def test_returns_404_when_no_pipeline_has_the_id() -> None:
    response = await post_case({"pipelineId": "pip_missing", "customerGroups": []})

    assert response.status_code == HTTPStatus.NOT_FOUND
