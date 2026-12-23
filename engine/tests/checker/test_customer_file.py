"""Tests for opening a customer's upload: the file the model gets, and the text code reads."""

from io import BytesIO

import pytest
from pypdf import PdfReader

from casefile.case import ContentType, UploadedDocument
from casefile.checker.customer_file import read_file, read_page_texts
from casefile.store import file_store
from casefile.store.repository.document import create_document
from tests.saved_pipelines import save_case
from tests.uploads import PNG, make_new_document, make_pdf, make_text_pdf

pytestmark = pytest.mark.usefixtures("test_database")


async def save_passport(
    content: bytes, content_type: ContentType = "application/pdf"
) -> UploadedDocument:
    """A file saved as a customer's passport."""
    case = await save_case()
    new_document = make_new_document(case.case_id, "passport")
    await file_store.files.save_bytes(new_document.file_path, content)
    return await create_document(new_document.model_copy(update={"content_type": content_type}))


async def test_read_file_opens_a_copy_of_a_pdf_locked_against_changes() -> None:
    page_count = 2
    locked = make_pdf(page_count, owner_password="bank")
    document = await save_passport(locked)

    content = await read_file(document)

    copy = PdfReader(BytesIO(content))
    assert not copy.is_encrypted
    assert len(copy.pages) == page_count
    # The customer's own file stays as it was.
    assert await file_store.files.read_bytes(document.file_path) == locked


@pytest.mark.parametrize(
    ("content", "content_type"),
    [
        pytest.param(make_pdf(), "application/pdf", id="pdf-with-no-lock"),
        pytest.param(PNG, "image/png", id="photo"),
    ],
)
async def test_read_file_returns_any_other_file_unchanged(
    content: bytes, content_type: ContentType
) -> None:
    document = await save_passport(content, content_type)

    assert await read_file(document) == content


async def test_read_page_texts_gives_each_pages_text_in_order() -> None:
    content = make_text_pdf("Full name Ahmed Samir Hassan", "Expiry date 30 November 2027")
    document = await save_passport(content)

    texts = await read_page_texts(document, content)

    assert texts == ["Full name Ahmed Samir Hassan", "Expiry date 30 November 2027"]


async def test_read_page_texts_finds_no_text_on_a_photo_or_a_blank_page() -> None:
    photo = await save_passport(PNG, "image/png")
    blank = await save_passport(make_pdf())

    assert await read_page_texts(photo, PNG) == [""]
    assert await read_page_texts(blank, make_pdf()) == [""]
