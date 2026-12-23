"""Tests for the document repository: uploads, the newest of each, and what their checks say."""

import pytest

from casefile.case import DocumentCheck, Fact
from casefile.store.repository.document import (
    create_document,
    list_documents,
    save_document_check,
    save_facts,
    stop_unfinished_checks,
)
from tests.saved_pipelines import save_case
from tests.uploads import make_new_document

pytestmark = pytest.mark.usefixtures("test_database")


async def test_list_documents_returns_an_upload_as_it_was_recorded() -> None:
    case = await save_case()

    document = await create_document(make_new_document(case.case_id, "passport"))

    assert document.document_id.startswith("doc_")
    assert document.status == "checking"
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


async def test_save_document_check_saves_it_on_that_upload_only() -> None:
    case = await save_case()
    passport = await create_document(make_new_document(case.case_id, "passport"))
    iqama = await create_document(make_new_document(case.case_id, "iqama"))
    check = DocumentCheck(status="wrong_document", looks_like="iqama")

    await save_document_check(passport.document_id, check)

    checked = passport.model_copy(update=check.model_dump())
    assert await list_documents(case.case_id) == [checked, iqama]


async def test_save_facts_saves_them_on_that_upload_only() -> None:
    case = await save_case()
    passport = await create_document(make_new_document(case.case_id, "passport"))
    iqama = await create_document(make_new_document(case.case_id, "iqama"))
    expiry = Fact(
        name="expiry_date",
        kind="date",
        status="verified",
        value="2027-11-30",
        page=1,
        quote="Expiry date 30 November 2027",
    )
    facts = [expiry, Fact(name="full_name", kind="text", status="not_found")]

    await save_facts(passport.document_id, facts)

    read = passport.model_copy(update={"facts": facts})
    assert await list_documents(case.case_id) == [read, iqama]


async def test_stop_unfinished_checks_fails_only_those_still_running() -> None:
    case = await save_case()
    passport = await create_document(make_new_document(case.case_id, "passport"))
    await save_document_check(passport.document_id, DocumentCheck(status="confirmed"))
    await create_document(make_new_document(case.case_id, "iqama"))

    await stop_unfinished_checks()

    statuses = {found.type: found.status for found in await list_documents(case.case_id)}
    assert statuses == {"passport": "confirmed", "iqama": "check_failed"}
