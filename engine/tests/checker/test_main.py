"""Tests for the checker's entry points: a customer starts a case, uploads documents, submits.

No test calls a model: each upload's check, and each reading of one, gets a canned answer.
"""

from pathlib import Path

import pytest

from casefile.api.routes.checker.start_case.models import StartCaseRequest
from casefile.api.routes.checker.upload_document.models import UploadDocumentRequest
from casefile.checker.extract_facts.schema import FoundFacts
from casefile.checker.main import start_case, start_checks, upload_document
from casefile.errors import AIError, ConflictError, ErrorCode, InputError, NotFoundError
from casefile.store.repository.case import get_case
from casefile.store.repository.document import save_facts
from tests.factories import PASSPORT
from tests.fakes.model_client import FakeModelClient
from tests.fakes.task_runner import FakeTaskRunner
from tests.saved_pipelines import (
    GROUPED_DOCUMENTS,
    IQAMA,
    SALARY_LETTER,
    save_approved_pipeline,
    save_case,
    save_confirmed_document,
    save_drafted_pipeline,
)
from tests.uploads import PNG, RIGHT_DOCUMENT, make_file, make_found_fact, make_pdf

pytestmark = pytest.mark.usefixtures("test_database")

# What the model reads on a passport: its first fact, the full name.
PASSPORT_NAME = FoundFacts(
    facts=[make_found_fact(1, "Ahmed Samir Hassan", "Full name Ahmed Samir Hassan")]
)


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

    document = await upload_document(
        case.case_id, make_upload("passport", content), FakeTaskRunner()
    )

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
    first = await upload_document(
        case.case_id, make_upload("passport", make_pdf()), FakeTaskRunner()
    )

    second = await upload_document(case.case_id, make_upload("passport", PNG), FakeTaskRunner())

    assert (await get_case(case.case_id)).documents == [second]
    assert (saved_files / first.file_path).exists()


async def test_upload_document_takes_a_document_only_the_customers_group_needs() -> None:
    case = await save_case("Foreign residents")

    document = await upload_document(case.case_id, make_upload("iqama", PNG), FakeTaskRunner())

    assert document.type == "iqama"


@pytest.mark.parametrize("document_type", ["iqama", "library_card"])
async def test_upload_document_refuses_one_this_customer_is_not_asked_for(
    document_type: str, saved_files: Path
) -> None:
    case = await save_case("Employees")

    with pytest.raises(InputError, match="isn't asked for"):
        await upload_document(case.case_id, make_upload(document_type, PNG), FakeTaskRunner())

    assert list(saved_files.iterdir()) == []


async def test_upload_document_saves_nothing_when_the_file_is_refused(saved_files: Path) -> None:
    case = await save_case()

    with pytest.raises(InputError, match="Only PDF, JPG and PNG"):
        await upload_document(
            case.case_id, make_upload("passport", b"a Word file"), FakeTaskRunner()
        )

    assert (await get_case(case.case_id)).documents == []
    assert list(saved_files.iterdir()) == []


async def test_upload_document_raises_when_no_case_has_the_id() -> None:
    with pytest.raises(NotFoundError):
        await upload_document("case_missing", make_upload("passport", PNG), FakeTaskRunner())


async def test_upload_document_checks_the_file_after_the_customer_has_an_answer(
    fake_model: FakeModelClient,
) -> None:
    fake_model.answers.append(RIGHT_DOCUMENT)
    case = await save_case("Foreign residents")
    background_tasks = FakeTaskRunner()

    document = await upload_document(case.case_id, make_upload("iqama", PNG), background_tasks)

    assert document.status == "checking"
    assert fake_model.questions == []

    await background_tasks.run_tasks()

    [checked] = (await get_case(case.case_id)).documents
    assert checked.status == "confirmed"
    # The model is told of the documents this customer needs, and no other customer's.
    assert "passport:" in fake_model.questions[0].content
    assert "salary_letter:" not in fake_model.questions[0].content


async def test_a_replaced_files_check_does_not_change_the_newer_files_result(
    fake_model: FakeModelClient,
) -> None:
    unreadable = RIGHT_DOCUMENT.model_copy(update={"is_readable": False})
    case = await save_case()
    first_check = FakeTaskRunner()
    second_check = FakeTaskRunner()
    await upload_document(case.case_id, make_upload("passport", PNG), first_check)
    await upload_document(case.case_id, make_upload("passport", PNG), second_check)
    fake_model.answers.extend([RIGHT_DOCUMENT, unreadable])

    # The first file's check ends last.
    await second_check.run_tasks()
    await first_check.run_tasks()

    [passport] = (await get_case(case.case_id)).documents
    assert passport.status == "confirmed"


async def test_a_check_the_model_never_answers_is_saved_as_failed(
    fake_model: FakeModelClient,
) -> None:
    fake_model.error = AIError("the model returned no answer in 2 attempts")
    case = await save_case()
    background_tasks = FakeTaskRunner()
    await upload_document(case.case_id, make_upload("passport", PNG), background_tasks)

    await background_tasks.run_tasks()

    [passport] = (await get_case(case.case_id)).documents
    assert passport.status == "check_failed"


async def test_a_check_a_bug_stops_is_saved_as_failed_and_raised(
    fake_model: FakeModelClient,
) -> None:
    # RuntimeError stands in for any bug.
    fake_model.error = RuntimeError("a bug")
    case = await save_case()
    background_tasks = FakeTaskRunner()
    await upload_document(case.case_id, make_upload("passport", PNG), background_tasks)

    with pytest.raises(RuntimeError):
        await background_tasks.run_tasks()

    [passport] = (await get_case(case.case_id)).documents
    assert passport.status == "check_failed"


async def test_start_checks_reads_each_document_after_the_customer_has_an_answer(
    fake_model: FakeModelClient,
) -> None:
    fake_model.answers.append(PASSPORT_NAME)
    case = await save_case("Foreign residents")
    await save_confirmed_document(case.case_id, "passport")
    await save_confirmed_document(case.case_id, "iqama")
    background_tasks = FakeTaskRunner()

    submitted = await start_checks(case.case_id, background_tasks)

    assert submitted.status == "checking"
    assert fake_model.questions == []

    await background_tasks.run_tasks()

    checked = await get_case(case.case_id)
    facts = {document.type: document.facts for document in checked.documents}
    assert checked.status == "in_review"
    assert facts["passport"] is not None
    assert [fact.status for fact in facts["passport"]] == ["unverified", "not_found"]
    # The rules need no fact from the test pipeline's iqama, so there was nothing to ask.
    assert facts["iqama"] == []


async def test_start_checks_refuses_a_case_with_a_document_missing_or_not_confirmed() -> None:
    case = await save_case("Foreign residents")
    await save_confirmed_document(case.case_id, "passport")
    await upload_document(case.case_id, make_upload("iqama", PNG), FakeTaskRunner())

    with pytest.raises(ConflictError, match="not confirmed yet: iqama"):
        await start_checks(case.case_id, FakeTaskRunner())

    assert (await get_case(case.case_id)).status == "collecting"


async def test_a_submitted_case_takes_no_file_and_no_second_submit() -> None:
    case = await save_case()
    await save_confirmed_document(case.case_id, "passport")
    await start_checks(case.case_id, FakeTaskRunner())

    with pytest.raises(ConflictError, match="were submitted"):
        await upload_document(case.case_id, make_upload("passport", PNG), FakeTaskRunner())
    with pytest.raises(ConflictError, match="already submitted"):
        await start_checks(case.case_id, FakeTaskRunner())


@pytest.mark.parametrize(
    ("error", "error_code"),
    [
        pytest.param(AIError("no answer"), ErrorCode.AI_UNAVAILABLE, id="no-answer"),
        # RuntimeError stands in for any bug.
        pytest.param(RuntimeError("a bug"), ErrorCode.ENGINE_ERROR, id="bug"),
    ],
)
async def test_a_check_that_stops_hands_the_documents_back_with_why(
    fake_model: FakeModelClient, error: Exception, error_code: ErrorCode
) -> None:
    fake_model.error = error
    case = await save_case()
    await save_confirmed_document(case.case_id, "passport")
    background_tasks = FakeTaskRunner()
    await start_checks(case.case_id, background_tasks)

    # A bug is raised again, so the server logs it.
    if isinstance(error, RuntimeError):
        with pytest.raises(RuntimeError):
            await background_tasks.run_tasks()
    else:
        await background_tasks.run_tasks()

    returned = await get_case(case.case_id)
    assert (returned.status, returned.error_code) == ("collecting", error_code)


async def test_submitting_again_reads_only_what_was_not_read_before(
    fake_model: FakeModelClient,
) -> None:
    fake_model.answers.append(PASSPORT_NAME)
    case = await save_case()
    passport = await save_confirmed_document(case.case_id, "passport")
    await save_facts(passport.document_id, [])
    background_tasks = FakeTaskRunner()

    await start_checks(case.case_id, background_tasks)
    await background_tasks.run_tasks()

    assert (await get_case(case.case_id)).status == "in_review"
    assert fake_model.questions == []


def make_upload(document_type: str, content: bytes) -> UploadDocumentRequest:
    """What a customer sends: which document it is, and a file called scan.pdf."""
    return UploadDocumentRequest(type=document_type, file=make_file(content))


def make_request(pipeline_id: str, *customer_groups: str) -> StartCaseRequest:
    """What a customer sends: the pipeline, and the groups they chose."""
    return StartCaseRequest(pipeline_id=pipeline_id, customer_groups=list(customer_groups))
