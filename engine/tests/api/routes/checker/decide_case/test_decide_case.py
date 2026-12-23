"""Tests for POST /api/v1/cases/{case_id}/decision: the admin approves or rejects a case."""

from http import HTTPStatus

import pytest
from httpx import ASGITransport, AsyncClient, Response

from casefile.api.app import create_app
from casefile.store.repository.case import get_case
from tests.saved_pipelines import save_case, save_case_in_review

pytestmark = pytest.mark.usefixtures("test_database")

APPROVAL = {"outcome": "approved", "reason": "Everything matches."}


async def post_decision(case_id: str, body: dict[str, str]) -> Response:
    """Decide the case with this id."""
    transport = ASGITransport(app=create_app())
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        return await client.post(f"/api/v1/cases/{case_id}/decision", json=body)


async def test_returns_201_with_the_decision_and_closes_the_case() -> None:
    case = await save_case_in_review()

    response = await post_decision(case.case_id, {"outcome": "rejected", "reason": " Differs. "})

    decision = response.json()
    assert response.status_code == HTTPStatus.CREATED
    assert decision["decisionId"].startswith("dec_")
    assert (decision["outcome"], decision["reason"]) == ("rejected", "Differs.")
    assert (await get_case(case.case_id)).status == "rejected"


async def test_returns_409_when_the_case_was_already_decided() -> None:
    case = await save_case_in_review()
    await post_decision(case.case_id, APPROVAL)

    response = await post_decision(case.case_id, APPROVAL)

    assert response.status_code == HTTPStatus.CONFLICT


async def test_returns_409_while_the_customer_still_uploads_documents() -> None:
    case = await save_case()

    response = await post_decision(case.case_id, APPROVAL)

    assert response.status_code == HTTPStatus.CONFLICT


@pytest.mark.parametrize(
    "body",
    [
        {"outcome": "approved", "reason": "   "},
        {"outcome": "approved"},
        {"outcome": "maybe", "reason": "Not sure."},
        {**APPROVAL, "decidedBy": "someone"},
    ],
    ids=["empty reason", "no reason", "another outcome", "unknown field"],
)
async def test_returns_422_when_the_decision_is_not_complete(body: dict[str, str]) -> None:
    case = await save_case_in_review()

    response = await post_decision(case.case_id, body)

    assert response.status_code == HTTPStatus.UNPROCESSABLE_ENTITY
    assert (await get_case(case.case_id)).decision is None


async def test_returns_404_when_no_case_has_the_id() -> None:
    response = await post_decision("case_missing", APPROVAL)

    assert response.status_code == HTTPStatus.NOT_FOUND
