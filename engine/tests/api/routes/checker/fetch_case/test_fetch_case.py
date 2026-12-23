"""Tests for GET /api/v1/cases/{case_id}: the customer reads their case."""

from http import HTTPStatus

import pytest
from httpx import ASGITransport, AsyncClient, Response

from casefile.api.app import create_app
from casefile.case import NewCase
from casefile.store.repository.case import create_case
from casefile.store.repository.document import create_document
from tests.saved_pipelines import GROUPED_DOCUMENTS, save_approved_pipeline, save_case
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
        "createdAt": created_at,
        "documents": [],
    }


async def test_lists_what_the_customer_uploaded_without_where_the_file_is_kept() -> None:
    case = await save_case()
    document = await create_document(make_new_document(case.case_id, "passport"))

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
        }
    ]


async def test_returns_404_when_no_case_has_the_id() -> None:
    response = await get_case_response("case_missing")

    assert response.status_code == HTTPStatus.NOT_FOUND
