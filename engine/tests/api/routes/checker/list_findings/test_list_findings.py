"""Tests for GET /api/v1/cases/{case_id}/findings: what the admin reads before deciding."""

from http import HTTPStatus

import pytest
from httpx import ASGITransport, AsyncClient, Response

from casefile.api.app import create_app
from casefile.store.repository.case import finish_check, save_decision
from tests.findings import make_evidence, make_finding
from tests.saved_pipelines import save_case, save_case_in_review, save_confirmed_document

pytestmark = pytest.mark.usefixtures("test_database")


async def get_findings(case_id: str) -> Response:
    """Ask for the findings of the case with this id."""
    transport = ASGITransport(app=create_app())
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        return await client.get(f"/api/v1/cases/{case_id}/findings")


async def test_lists_every_finding_with_its_evidence_not_only_what_the_customer_can_fix() -> None:
    case = await save_case()
    passport = await save_confirmed_document(case.case_id, "passport")
    failed = make_finding("fail", make_evidence(passport), message="The names differ.")
    passed = make_finding("pass", make_evidence(passport), rule_id="passport_uploaded")
    await finish_check(case.case_id, [failed, passed], "in_review")

    response = await get_findings(case.case_id)

    items = response.json()["items"]
    assert response.status_code == HTTPStatus.OK
    assert [item["status"] for item in items] == ["fail", "pass"]
    assert items[0] == {
        "ruleId": "not_expired_check",
        "status": "fail",
        "message": "The names differ.",
        "evidence": [
            {
                "document": "passport",
                "documentId": passport.document_id,
                "page": 1,
                "quote": "Expiry date 30 November 2025",
            }
        ],
    }


async def test_has_no_findings_and_no_decision_before_the_case_is_checked() -> None:
    case = await save_case()

    response = await get_findings(case.case_id)

    assert response.json() == {"items": [], "decision": None}


async def test_shows_the_admin_what_was_decided_and_why() -> None:
    case = await save_case_in_review()
    decision = await save_decision(case.case_id, "approved", "Everything matches.")

    response = await get_findings(case.case_id)

    assert response.json()["decision"] == {
        "decisionId": decision.decision_id,
        "outcome": "approved",
        "reason": "Everything matches.",
        "decidedAt": decision.decided_at.isoformat().replace("+00:00", "Z"),
    }


async def test_returns_404_when_no_case_has_the_id() -> None:
    response = await get_findings("case_missing")

    assert response.status_code == HTTPStatus.NOT_FOUND
