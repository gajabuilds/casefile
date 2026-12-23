"""Tests for GET /api/v1/cases/{case_id}: the customer reads their case."""

from http import HTTPStatus

import pytest
from httpx import ASGITransport, AsyncClient, Response

from casefile.api.app import create_app
from casefile.case import DocumentCheck, Fact, NewCase
from casefile.store.repository.case import create_case, finish_check, save_decision
from casefile.store.repository.document import create_document, save_document_check, save_facts
from tests.findings import make_evidence, make_finding
from tests.saved_pipelines import (
    GROUPED_DOCUMENTS,
    save_approved_pipeline,
    save_case,
    save_case_in_review,
)
from tests.uploads import make_new_document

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
        "errorCode": None,
        "createdAt": created_at,
        "documents": [],
        "findings": [],
    }


async def test_tells_the_customer_the_outcome_but_not_the_admins_reason() -> None:
    case = await save_case_in_review()
    await save_decision(case.case_id, "rejected", "The names differ.")

    response = await get_case_response(case.case_id)

    assert response.json()["status"] == "rejected"
    assert "names differ" not in response.text


async def test_lists_each_upload_and_its_check_without_where_the_file_is_kept() -> None:
    case = await save_case()
    document = await create_document(make_new_document(case.case_id, "passport"))
    check = DocumentCheck(status="wrong_document", looks_like="iqama")
    await save_document_check(document.document_id, check)

    response = await get_case_response(case.case_id)

    uploaded_at = document.uploaded_at.isoformat().replace("+00:00", "Z")
    assert response.json()["documents"] == [
        {
            "documentId": document.document_id,
            "type": "passport",
            "fileName": "scan.pdf",
            "contentType": "application/pdf",
            "sizeBytes": document.size_bytes,
            "pageCount": 1,
            "uploadedAt": uploaded_at,
            "status": "wrong_document",
            "looksLike": "iqama",
            "facts": None,
            "canReplace": True,
        }
    ]


async def test_lists_each_fact_read_with_its_page_and_words() -> None:
    case = await save_case()
    document = await create_document(make_new_document(case.case_id, "passport"))
    name = Fact(
        name="full_name",
        kind="text",
        status="unverified",
        value="Ahmed Samir Hassan",
        page=1,
        quote="Full name Ahmed Samir Hassan",
    )
    missing = Fact(name="expiry_date", kind="date", status="not_found")
    await save_facts(document.document_id, [name, missing])

    response = await get_case_response(case.case_id)

    assert response.json()["documents"][0]["facts"] == [
        {
            "name": "full_name",
            "kind": "text",
            "status": "unverified",
            "value": "Ahmed Samir Hassan",
            "page": 1,
            "quote": "Full name Ahmed Samir Hassan",
        },
        {
            "name": "expiry_date",
            "kind": "date",
            "status": "not_found",
            "value": None,
            "page": None,
            "quote": None,
        },
    ]


async def test_lists_what_the_customer_has_to_fix_and_nothing_that_is_for_the_admin() -> None:
    case = await save_case()
    document = await create_document(make_new_document(case.case_id, "passport"))
    evidence = make_evidence(document)
    findings = [
        make_finding("fix", evidence, message="The passport expired on 30 Nov 2025."),
        make_finding("fail", evidence, rule_id="name_matches"),
        make_finding("review", evidence, rule_id="is_recent"),
        make_finding("pass", evidence, rule_id="is_uploaded"),
    ]
    await finish_check(case.case_id, findings, "needs_fix")

    response = await get_case_response(case.case_id)

    assert response.json()["status"] == "needs_fix"
    assert response.json()["documents"][0]["canReplace"] is True
    assert response.json()["findings"] == [
        {
            "ruleId": "not_expired_check",
            "message": "The passport expired on 30 Nov 2025.",
            "evidence": [
                {
                    "document": "passport",
                    "documentId": document.document_id,
                    "page": 1,
                    "quote": "Expiry date 30 November 2025",
                }
            ],
        }
    ]


async def test_returns_404_when_no_case_has_the_id() -> None:
    response = await get_case_response("case_missing")

    assert response.status_code == HTTPStatus.NOT_FOUND
