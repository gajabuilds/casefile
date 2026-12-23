"""Tests for GET /api/v1/cases: every customer's case, newest first."""

from http import HTTPStatus

import pytest
from httpx import ASGITransport, AsyncClient, Response

from casefile.api.app import create_app
from tests.saved_pipelines import save_case, save_case_in_review

pytestmark = pytest.mark.usefixtures("test_database")


async def list_cases() -> Response:
    """Ask for the list of cases."""
    transport = ASGITransport(app=create_app())
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        return await client.get("/api/v1/cases")


async def test_lists_every_case_newest_first_with_where_it_stands() -> None:
    older = await save_case("Employees")
    newer = await save_case_in_review()

    response = await list_cases()

    assert response.status_code == HTTPStatus.OK
    assert response.json() == {
        "items": [
            {
                "caseId": newer.case_id,
                "country": "SA",
                "product": "investment account",
                "customerGroups": [],
                "status": "in_review",
                "createdAt": newer.created_at.isoformat().replace("+00:00", "Z"),
            },
            {
                "caseId": older.case_id,
                "country": "SA",
                "product": "investment account",
                "customerGroups": ["Employees"],
                "status": "collecting",
                "createdAt": older.created_at.isoformat().replace("+00:00", "Z"),
            },
        ]
    }


async def test_returns_an_empty_list_when_there_are_no_cases() -> None:
    response = await list_cases()

    assert response.status_code == HTTPStatus.OK
    assert response.json() == {"items": []}
