"""Tests for Extract facts: what the model is asked, and which of its facts are kept."""

import pytest
from pydantic import ValidationError

from casefile.case import ContentType, Fact, UploadedDocument
from casefile.checker.extract_facts.main import extract_facts
from casefile.checker.extract_facts.schema import FoundFacts
from casefile.config import settings
from casefile.errors import AIError
from casefile.store import file_store
from casefile.store.repository.document import create_document
from tests.factories import PASSPORT
from tests.fakes.model_client import FakeModelClient
from tests.saved_pipelines import IQAMA, save_case
from tests.uploads import PNG, make_found_fact, make_new_document, make_text_pdf

pytestmark = pytest.mark.usefixtures("test_database")

# Enough words for a real page: a scan has at most a scanner app's stamp.
PASSPORT_TEXT = (
    "Passport of a specimen country, for tests only Full name Ahmed Samir Hassan "
    "Expiry date 30 November 2027"
)

# PASSPORT's facts are the full name, then the expiry date.
NAME = make_found_fact(1, "Ahmed Samir Hassan", "Full name Ahmed Samir Hassan")
EXPIRY = make_found_fact(2, "2027-11-30", "Expiry date 30 November 2027")
WRONG_EXPIRY = make_found_fact(2, "2035-11-30", "Expiry date 30 November 2035")

NAME_FACT = Fact(
    name="full_name",
    kind="text",
    status="verified",
    value="Ahmed Samir Hassan",
    page=1,
    quote="Full name Ahmed Samir Hassan",
)
EXPIRY_FACT = Fact(
    name="expiry_date",
    kind="date",
    status="verified",
    value="2027-11-30",
    page=1,
    quote="Expiry date 30 November 2027",
)
NO_EXPIRY = Fact(name="expiry_date", kind="date", status="not_found")


async def save_passport(
    content: bytes | None = None, content_type: ContentType = "application/pdf"
) -> UploadedDocument:
    """A file saved as a customer's passport: a one-page PDF unless a test gives another."""
    case = await save_case()
    new_document = make_new_document(case.case_id, "passport")
    file = make_text_pdf(PASSPORT_TEXT) if content is None else content
    await file_store.files.save_bytes(new_document.file_path, file)
    return await create_document(new_document.model_copy(update={"content_type": content_type}))


async def test_extract_facts_returns_each_fact_with_its_page_and_words(
    fake_model: FakeModelClient,
) -> None:
    # The model may list them in any order.
    fake_model.answers.append(FoundFacts(facts=[EXPIRY, NAME]))

    facts = await extract_facts(await save_passport(), PASSPORT)

    assert facts == [NAME_FACT, EXPIRY_FACT]


async def test_extract_facts_marks_a_fact_the_document_does_not_show_and_asks_no_more(
    fake_model: FakeModelClient,
) -> None:
    fake_model.answers.append(FoundFacts(facts=[NAME]))

    facts = await extract_facts(await save_passport(), PASSPORT)

    assert facts == [NAME_FACT, NO_EXPIRY]
    assert len(fake_model.questions) == 1


async def test_extract_facts_asks_again_only_for_the_fact_whose_words_are_not_on_the_page(
    fake_model: FakeModelClient,
) -> None:
    # Asked again, the expiry date is the only fact on the list, so its number is 1.
    corrected = EXPIRY.model_copy(update={"fact": 1})
    fake_model.answers.extend(
        [FoundFacts(facts=[NAME, WRONG_EXPIRY]), FoundFacts(facts=[corrected])]
    )

    facts = await extract_facts(await save_passport(), PASSPORT)

    second_question = fake_model.questions[1].content
    assert facts == [NAME_FACT, EXPIRY_FACT]
    assert "1. expiry_date (date)" in second_question
    assert "full_name" not in second_question
    assert 'the words "Expiry date 30 November 2035" aren\'t on page 1' in second_question


async def test_extract_facts_drops_a_fact_still_not_proven_after_the_retry(
    fake_model: FakeModelClient,
) -> None:
    still_wrong = WRONG_EXPIRY.model_copy(update={"fact": 1})
    fake_model.answers.extend(
        [FoundFacts(facts=[NAME, WRONG_EXPIRY]), FoundFacts(facts=[still_wrong])]
    )

    facts = await extract_facts(await save_passport(), PASSPORT)

    assert facts == [NAME_FACT, NO_EXPIRY]
    assert len(fake_model.questions) == 1 + settings.facts_retries


async def test_extract_facts_keeps_a_photos_facts_as_unverified(
    fake_model: FakeModelClient,
) -> None:
    fake_model.answers.append(FoundFacts(facts=[NAME, EXPIRY]))
    photo = await save_passport(PNG, "image/png")

    facts = await extract_facts(photo, PASSPORT)

    assert facts == [
        NAME_FACT.model_copy(update={"status": "unverified"}),
        EXPIRY_FACT.model_copy(update={"status": "unverified"}),
    ]


async def test_extract_facts_ignores_a_number_that_is_not_on_the_list(
    fake_model: FakeModelClient,
) -> None:
    unlisted = NAME.model_copy(update={"fact": 3})
    fake_model.answers.append(FoundFacts(facts=[NAME, EXPIRY, unlisted]))

    assert await extract_facts(await save_passport(), PASSPORT) == [NAME_FACT, EXPIRY_FACT]


async def test_extract_facts_shows_the_small_model_the_file_and_the_facts_to_find(
    fake_model: FakeModelClient,
) -> None:
    fake_model.answers.append(FoundFacts(facts=[NAME, EXPIRY]))

    await extract_facts(await save_passport(), PASSPORT)

    [question] = fake_model.questions
    assert (question.model, question.effort) == (settings.model_small, "low")
    assert f"The document: {PASSPORT.description}" in question.content
    assert "1. full_name (text)\n2. expiry_date (date)" in question.content
    assert question.about_file is not None
    assert question.about_file.file == make_text_pdf(PASSPORT_TEXT)


async def test_extract_facts_asks_nothing_when_the_rules_need_no_fact(
    fake_model: FakeModelClient,
) -> None:
    assert await extract_facts(await save_passport(), IQAMA) == []
    assert fake_model.questions == []


async def test_extract_facts_raises_ai_error_when_the_model_does_not_answer_in_time(
    fake_model: FakeModelClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    fake_model.is_hanging = True
    short = settings.model_copy(update={"facts_timeout_seconds": 0.01})
    monkeypatch.setattr("casefile.checker.extract_facts.main.settings", short)
    document = await save_passport()

    with pytest.raises(AIError, match="no answer within"):
        await extract_facts(document, PASSPORT)


async def test_extract_facts_keeps_the_customers_data_out_of_the_error_for_a_broken_answer(
    fake_model: FakeModelClient,
) -> None:
    cut_off = '{"facts": [{"fact": 1, "value": "Ahmed Samir Hassan'
    with pytest.raises(ValidationError) as broken:
        FoundFacts.model_validate_json(cut_off)
    fake_model.error = broken.value
    document = await save_passport()

    with pytest.raises(AIError) as raised:
        await extract_facts(document, PASSPORT)

    assert "Ahmed" in str(broken.value)
    assert "Ahmed" not in str(raised.value)
    # The logger prints the cause too, unless the error says to leave it out.
    assert raised.value.__cause__ is None
    assert raised.value.__suppress_context__
