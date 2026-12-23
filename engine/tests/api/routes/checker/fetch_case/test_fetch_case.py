"""Tests for GET /api/v1/cases/{case_id}: the customer reads their case."""

from http import HTTPStatus

import pytest
from httpx import ASGITransport, AsyncClient, Response

from casefile.api.app import create_app
from casefile.case import NewCase
from casefile.store.repository.case import create_case
from tests.saved_pipelines import GROUPED_DOCUMENTS, save_approved_pipeline

pytestmark = pytest.mark.usefixtures("test_database")


async def get_case_response(case_id: str) -> Response:
    """Fetch the case with this id."""
    transport = ASGITransport(app=create_app())
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        return await client.get(f"/api/v1/cases/{case_id}")


async def test_returns_200_with_the_case_as_it_was_started() -> None:
    pipeline = await save_approved_pipeline(GROUPED_DOCUMENTS)
    new_case = NewCase(pipeline_id=pipeline.pipeline_id, customer_groups=["Employees"])
    case = await create_case(new_case)

    response = await get_case_response(case.case_id)

    created_at = case.created_at.isoformat().replace("+00:00", "Z")
    assert response.status_code == HTTPStatus.OK
    assert response.json() == {
        "caseId": case.case_id,
        "pipelineId": pipeline.pipeline_id,
        "customerGroups": ["Employees"],
        "status": "collecting",
        "createdAt": created_at,
    }


async def test_returns_404_when_no_case_has_the_id() -> None:
    response = await get_case_response("case_missing")

    assert response.status_code == HTTPStatus.NOT_FOUND
