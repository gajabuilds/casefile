"""Tests for POST /api/v1/cases/{case_id}/checks: the customer submits their documents."""

from http import HTTPStatus

import pytest
from httpx import ASGITransport, AsyncClient, Response

from casefile.api.app import create_app
from casefile.checker.extract_facts.schema import FoundFacts
from casefile.store.repository.case import finish_check, get_case
from tests.fakes.model_client import FakeModelClient
from tests.findings import make_evidence, make_finding
from tests.saved_pipelines import save_case, save_confirmed_document
from tests.uploads import make_found_fact

pytestmark = pytest.mark.usefixtures("test_database")

NAME = make_found_fact(1, "Ahmed Samir Hassan", "Full name Ahmed Samir Hassan")


async def post_checks(case_id: str) -> Response:
    """Submit the case with this id."""
    transport = ASGITransport(app=create_app())
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        return await client.post(f"/api/v1/cases/{case_id}/checks")


async def test_returns_202_with_the_case_being_checked_then_reads_its_documents(
    fake_model: FakeModelClient,
) -> None:
    fake_model.answers.append(FoundFacts(facts=[NAME]))
    case = await save_case()
    await save_confirmed_document(case.case_id, "passport")

    response = await post_checks(case.case_id)

    checked = await get_case(case.case_id)
    assert response.status_code == HTTPStatus.ACCEPTED
    assert response.json()["status"] == "checking"
    assert response.json()["documents"][0]["facts"] is None
    assert checked.status == "in_review"
    assert checked.documents[0].facts is not None


async def test_returns_409_when_a_document_is_not_confirmed() -> None:
    case = await save_case()

    response = await post_checks(case.case_id)

    assert response.status_code == HTTPStatus.CONFLICT


async def test_returns_409_when_a_document_still_needs_fixing() -> None:
    case = await save_case()
    passport = await save_confirmed_document(case.case_id, "passport")
    finding = make_finding("fix", make_evidence(passport))
    await finish_check(case.case_id, [finding], "needs_fix")

    response = await post_checks(case.case_id)

    assert response.status_code == HTTPStatus.CONFLICT


async def test_returns_404_when_no_case_has_the_id() -> None:
    response = await post_checks("case_missing")

    assert response.status_code == HTTPStatus.NOT_FOUND
