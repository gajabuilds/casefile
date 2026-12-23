"""Tests for Confirm document: what the model is shown, and the result from its answers."""

from io import BytesIO

import pytest
from pypdf import PdfReader

from casefile.case import ContentType, DocumentCheck, UploadedDocument
from casefile.checker.confirm_document.main import confirm_document
from casefile.checker.confirm_document.schema import DocumentVerdict
from casefile.config import settings
from casefile.errors import AIError
from casefile.rules.rule import DocumentType
from casefile.store import file_store
from casefile.store.repository.document import create_document
from tests.factories import PASSPORT
from tests.fakes.model_client import FakeModelClient
from tests.saved_pipelines import IQAMA, save_case
from tests.uploads import PNG, RIGHT_DOCUMENT, make_new_document, make_pdf

pytestmark = pytest.mark.usefixtures("test_database")

ASKED_FOR: list[DocumentType] = [PASSPORT, IQAMA]

# Where each is on the list the model reads, which counts from 1.
PASSPORT_NUMBER = 1
IQAMA_NUMBER = 2


async def save_iqama(content: bytes, content_type: ContentType = "image/png") -> UploadedDocument:
    """A file saved as a customer's Iqama, waiting for its check."""
    case = await save_case("Foreign residents")
    new_document = make_new_document(case.case_id, "iqama")
    await file_store.files.save_bytes(new_document.file_path, content)
    return await create_document(new_document.model_copy(update={"content_type": content_type}))


def make_verdict(**answers: bool | int) -> DocumentVerdict:
    """The model's answers about the right document, with these changed."""
    return RIGHT_DOCUMENT.model_copy(update=answers)


@pytest.mark.parametrize(
    ("verdict", "expected"),
    [
        pytest.param(RIGHT_DOCUMENT, DocumentCheck(status="confirmed"), id="right"),
        pytest.param(
            make_verdict(is_right_document=False, looks_like=PASSPORT_NUMBER),
            DocumentCheck(status="wrong_document", looks_like="passport"),
            id="another-of-their-documents",
        ),
        pytest.param(
            make_verdict(is_right_document=False),
            DocumentCheck(status="wrong_document"),
            id="none-of-their-documents",
        ),
        pytest.param(
            make_verdict(is_complete=False), DocumentCheck(status="incomplete"), id="incomplete"
        ),
        pytest.param(
            make_verdict(is_readable=False, is_right_document=False, is_complete=False),
            DocumentCheck(status="unreadable"),
            id="unreadable-comes-first",
        ),
        pytest.param(
            make_verdict(is_right_document=False, is_complete=False, looks_like=PASSPORT_NUMBER),
            DocumentCheck(status="wrong_document", looks_like="passport"),
            id="wrong-comes-before-incomplete",
        ),
    ],
)
async def test_confirm_document_gives_the_first_problem_the_customer_has_to_fix(
    fake_model: FakeModelClient, verdict: DocumentVerdict, expected: DocumentCheck
) -> None:
    fake_model.answers.append(verdict)
    document = await save_iqama(PNG)

    assert await confirm_document(document, ASKED_FOR) == expected


@pytest.mark.parametrize("number", [IQAMA_NUMBER, IQAMA_NUMBER + 1, -1])
async def test_confirm_document_names_none_for_the_document_asked_for_or_one_not_listed(
    fake_model: FakeModelClient, number: int
) -> None:
    fake_model.answers.append(make_verdict(is_right_document=False, looks_like=number))
    document = await save_iqama(PNG)

    check = await confirm_document(document, ASKED_FOR)

    assert check == DocumentCheck(status="wrong_document")


async def test_confirm_document_shows_the_small_model_the_file_and_what_we_asked_for(
    fake_model: FakeModelClient,
) -> None:
    fake_model.answers.append(RIGHT_DOCUMENT)
    document = await save_iqama(PNG)

    await confirm_document(document, ASKED_FOR)

    [question] = fake_model.questions
    assert (question.model, question.effort) == (settings.model_small, "low")
    assert "Document asked for: iqama" in question.content
    assert f"1. passport: {PASSPORT.description}\n2. iqama:" in question.content
    assert question.about_file is not None
    assert question.about_file.file == PNG
    assert question.about_file.content_type == "image/png"


async def test_confirm_document_sends_an_open_copy_of_a_pdf_locked_against_changes(
    fake_model: FakeModelClient,
) -> None:
    fake_model.answers.append(RIGHT_DOCUMENT)
    page_count = 2
    locked = make_pdf(page_count, owner_password="bank")
    document = await save_iqama(locked, "application/pdf")

    await confirm_document(document, ASKED_FOR)

    question = fake_model.questions[0].about_file
    assert question is not None
    sent = PdfReader(BytesIO(question.file))
    assert not sent.is_encrypted
    assert len(sent.pages) == page_count
    # The customer's own file stays as it was.
    assert await file_store.files.read_bytes(document.file_path) == locked


async def test_confirm_document_sends_a_pdf_with_no_lock_unchanged(
    fake_model: FakeModelClient,
) -> None:
    fake_model.answers.append(RIGHT_DOCUMENT)
    content = make_pdf()
    document = await save_iqama(content, "application/pdf")

    await confirm_document(document, ASKED_FOR)

    question = fake_model.questions[0].about_file
    assert question is not None
    assert question.file == content


async def test_confirm_document_raises_ai_error_when_the_model_does_not_answer_in_time(
    fake_model: FakeModelClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    fake_model.is_hanging = True
    short = settings.model_copy(update={"confirm_timeout_seconds": 0.01})
    monkeypatch.setattr("casefile.checker.confirm_document.main.settings", short)
    document = await save_iqama(PNG)

    with pytest.raises(AIError, match="no answer within"):
        await confirm_document(document, ASKED_FOR)
