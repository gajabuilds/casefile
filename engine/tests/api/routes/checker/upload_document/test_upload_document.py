"""Tests for POST /api/v1/cases/{case_id}/documents: the customer uploads a document."""

from http import HTTPStatus

import pytest
from httpx import ASGITransport, AsyncClient, Response

from casefile.api.app import create_app
from casefile.store.repository.case import get_case, mark_checking
from tests.fakes.model_client import FakeModelClient
from tests.saved_pipelines import save_case
from tests.uploads import RIGHT_DOCUMENT, make_pdf

pytestmark = pytest.mark.usefixtures("test_database")


async def post_document(case_id: str, form: dict[str, str], content: bytes | None) -> Response:
    """Upload this content as iqama.pdf, with these form fields beside it."""
    files = None if content is None else {"file": ("iqama.pdf", content, "application/pdf")}
    transport = ASGITransport(app=create_app())
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        return await client.post(f"/api/v1/cases/{case_id}/documents", data=form, files=files)


async def test_returns_202_with_the_upload_being_checked_then_checks_it(
    fake_model: FakeModelClient,
) -> None:
    fake_model.answers.append(RIGHT_DOCUMENT)
    case = await save_case("Foreign residents")
    content = make_pdf()

    response = await post_document(case.case_id, {"type": "iqama"}, content)

    [saved] = (await get_case(case.case_id)).documents
    assert response.status_code == HTTPStatus.ACCEPTED
    assert response.json() == {
        "documentId": saved.document_id,
        "type": "iqama",
        "fileName": "iqama.pdf",
        "contentType": "application/pdf",
        "sizeBytes": len(content),
        "pageCount": 1,
        "uploadedAt": saved.uploaded_at.isoformat().replace("+00:00", "Z"),
        "status": "checking",
        "looksLike": None,
        "facts": None,
        "canReplace": True,
    }
    assert saved.status == "confirmed"


async def test_returns_422_with_what_to_fix_when_the_file_is_refused() -> None:
    case = await save_case("Foreign residents")

    response = await post_document(case.case_id, {"type": "iqama"}, b"not a PDF")

    assert response.status_code == HTTPStatus.UNPROCESSABLE_ENTITY
    assert response.json()["detail"] == "Only PDF, JPG and PNG files can be uploaded."


async def test_returns_422_when_the_customer_is_not_asked_for_the_document() -> None:
    case = await save_case("Employees")

    response = await post_document(case.case_id, {"type": "iqama"}, make_pdf())

    assert response.status_code == HTTPStatus.UNPROCESSABLE_ENTITY


async def test_returns_422_when_no_file_is_sent_or_a_field_is_unknown() -> None:
    case = await save_case("Foreign residents")
    unknown_field = {"type": "iqama", "status": "approved"}

    without_file = await post_document(case.case_id, {"type": "iqama"}, None)
    with_unknown_field = await post_document(case.case_id, unknown_field, make_pdf())

    assert without_file.status_code == HTTPStatus.UNPROCESSABLE_ENTITY
    assert with_unknown_field.status_code == HTTPStatus.UNPROCESSABLE_ENTITY


async def test_returns_409_once_the_customer_submitted() -> None:
    case = await save_case("Foreign residents")
    await mark_checking(case.case_id)

    response = await post_document(case.case_id, {"type": "iqama"}, make_pdf())

    assert response.status_code == HTTPStatus.CONFLICT


async def test_returns_404_when_no_case_has_the_id() -> None:
    response = await post_document("case_missing", {"type": "iqama"}, make_pdf())

    assert response.status_code == HTTPStatus.NOT_FOUND


def test_the_api_docs_describe_a_file_upload() -> None:
    routes = create_app().openapi()["paths"]

    body = routes["/api/v1/cases/{case_id}/documents"]["post"]["requestBody"]

    assert list(body["content"]) == ["multipart/form-data"]
