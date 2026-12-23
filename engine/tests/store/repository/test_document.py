"""Tests for the document repository: recording uploads, and the newest of each document."""

import pytest

from casefile.store.repository.document import create_document, list_documents
from tests.saved_pipelines import save_case
from tests.uploads import make_new_document

pytestmark = pytest.mark.usefixtures("test_database")


async def test_list_documents_returns_an_upload_as_it_was_recorded() -> None:
    case = await save_case()

    document = await create_document(make_new_document(case.case_id, "passport"))

    assert document.document_id.startswith("doc_")
    assert await list_documents(case.case_id) == [document]


async def test_list_documents_returns_the_newest_upload_of_each_document() -> None:
    case = await save_case()
    await create_document(make_new_document(case.case_id, "passport"))
    iqama = await create_document(make_new_document(case.case_id, "iqama"))
    newer_passport = await create_document(make_new_document(case.case_id, "passport"))

    found = await list_documents(case.case_id)

    assert sorted(document.document_id for document in found) == sorted(
        [iqama.document_id, newer_passport.document_id]
    )


async def test_list_documents_leaves_out_another_cases_uploads() -> None:
    case = await save_case()
    other_case = await save_case()
    await create_document(make_new_document(other_case.case_id, "passport"))

    assert await list_documents(case.case_id) == []
