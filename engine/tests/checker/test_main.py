"""Tests for the checker's entry points: a customer starts a case, and uploads documents."""

from pathlib import Path

import pytest

from casefile.api.routes.checker.start_case.models import StartCaseRequest
from casefile.api.routes.checker.upload_document.models import UploadDocumentRequest
from casefile.checker.main import start_case, upload_document
from casefile.errors import ConflictError, InputError, NotFoundError
from casefile.store.repository.case import get_case
from tests.factories import PASSPORT
from tests.saved_pipelines import (
    GROUPED_DOCUMENTS,
    IQAMA,
    SALARY_LETTER,
    save_approved_pipeline,
    save_case,
    save_drafted_pipeline,
)
from tests.uploads import PNG, make_file, make_pdf

pytestmark = pytest.mark.usefixtures("test_database")


async def test_start_case_saves_a_case_collecting_documents_for_the_groups_chosen() -> None:
    pipeline = await save_approved_pipeline(GROUPED_DOCUMENTS)

    case = await start_case(make_request(pipeline.pipeline_id, "Employees", "Foreign residents"))

    assert case.status == "collecting"
    assert case.pipeline_id == pipeline.pipeline_id
    assert case.customer_groups == ["Employees", "Foreign residents"]
    assert await get_case(case.case_id) == case


async def test_start_case_needs_no_group_when_a_document_is_for_every_customer() -> None:
    pipeline = await save_approved_pipeline(GROUPED_DOCUMENTS)

    case = await start_case(make_request(pipeline.pipeline_id))

    assert case.customer_groups == []


async def test_start_case_keeps_a_group_once_when_it_is_chosen_twice() -> None:
    pipeline = await save_approved_pipeline(GROUPED_DOCUMENTS)

    case = await start_case(make_request(pipeline.pipeline_id, "Employees", "Employees"))

    assert case.customer_groups == ["Employees"]


async def test_start_case_gives_each_customer_their_own_case() -> None:
    pipeline = await save_approved_pipeline([PASSPORT])

    first = await start_case(make_request(pipeline.pipeline_id))
    second = await start_case(make_request(pipeline.pipeline_id))

    assert first.case_id != second.case_id


async def test_start_case_refuses_a_group_no_document_is_for() -> None:
    pipeline = await save_approved_pipeline(GROUPED_DOCUMENTS)

    with pytest.raises(InputError, match="no customers called Tourists"):
        await start_case(make_request(pipeline.pipeline_id, "Employees", "Tourists"))


async def test_start_case_refuses_a_customer_no_document_is_for() -> None:
    pipeline = await save_approved_pipeline([IQAMA, SALARY_LETTER])

    with pytest.raises(InputError, match="no document is for this customer"):
        await start_case(make_request(pipeline.pipeline_id))


async def test_start_case_refuses_a_pipeline_the_admin_has_not_approved() -> None:
    pipeline = await save_drafted_pipeline([PASSPORT])

    with pytest.raises(ConflictError, match="isn't approved"):
        await start_case(make_request(pipeline.pipeline_id))


async def test_start_case_raises_when_no_pipeline_has_the_id() -> None:
    with pytest.raises(NotFoundError):
        await start_case(make_request("pip_missing"))


async def test_upload_document_keeps_the_file_and_records_it_on_the_case(
    saved_files: Path,
) -> None:
    case = await save_case()
    page_count = 2
    content = make_pdf(page_count)

    document = await upload_document(case.case_id, make_upload("passport", content))

    assert (saved_files / document.file_path).read_bytes() == content
    assert document.file_name == "scan.pdf"
    assert document.content_type == "application/pdf"
    assert document.size_bytes == len(content)
    assert document.page_count == page_count
    assert (await get_case(case.case_id)).documents == [document]


async def test_upload_document_replaces_the_one_before_and_keeps_its_file(
    saved_files: Path,
) -> None:
    case = await save_case()
    first = await upload_document(case.case_id, make_upload("passport", make_pdf()))

    second = await upload_document(case.case_id, make_upload("passport", PNG))

    assert (await get_case(case.case_id)).documents == [second]
    assert (saved_files / first.file_path).exists()


async def test_upload_document_takes_a_document_only_the_customers_group_needs() -> None:
    case = await save_case("Foreign residents")

    document = await upload_document(case.case_id, make_upload("iqama", PNG))

    assert document.type == "iqama"


@pytest.mark.parametrize("document_type", ["iqama", "library_card"])
async def test_upload_document_refuses_one_this_customer_is_not_asked_for(
    document_type: str, saved_files: Path
) -> None:
    case = await save_case("Employees")

    with pytest.raises(InputError, match="isn't asked for"):
        await upload_document(case.case_id, make_upload(document_type, PNG))

    assert list(saved_files.iterdir()) == []


async def test_upload_document_saves_nothing_when_the_file_is_refused(saved_files: Path) -> None:
    case = await save_case()

    with pytest.raises(InputError, match="Only PDF, JPG and PNG"):
        await upload_document(case.case_id, make_upload("passport", b"a Word file"))

    assert (await get_case(case.case_id)).documents == []
    assert list(saved_files.iterdir()) == []


async def test_upload_document_raises_when_no_case_has_the_id() -> None:
    with pytest.raises(NotFoundError):
        await upload_document("case_missing", make_upload("passport", PNG))


def make_upload(document_type: str, content: bytes) -> UploadDocumentRequest:
    """What a customer sends: which document it is, and a file called scan.pdf."""
    return UploadDocumentRequest(type=document_type, file=make_file(content))


def make_request(pipeline_id: str, *customer_groups: str) -> StartCaseRequest:
    """What a customer sends: the pipeline, and the groups they chose."""
    return StartCaseRequest(pipeline_id=pipeline_id, customer_groups=list(customer_groups))
