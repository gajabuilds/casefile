"""Tests for step 1, Receive request: which files pass File safety, and what a refusal says."""

import pytest

from casefile.case import ContentType
from casefile.checker.receive.main import BYTES_PER_MEGABYTE, receive_file
from casefile.config import settings
from casefile.errors import InputError
from tests.uploads import JPG, PNG, make_file, make_pdf

MAX_BYTES = settings.upload_max_megabytes * BYTES_PER_MEGABYTE
MAX_PHOTO_BYTES = settings.photo_max_megabytes * BYTES_PER_MEGABYTE
MAX_PAGES = settings.upload_max_pages


@pytest.mark.parametrize(
    ("content", "content_type"),
    [
        pytest.param(make_pdf(), "application/pdf", id="pdf"),
        pytest.param(JPG, "image/jpeg", id="jpg"),
        pytest.param(PNG, "image/png", id="png"),
    ],
)
async def test_receive_file_tells_the_kind_from_the_content_not_the_name(
    content: bytes, content_type: ContentType
) -> None:
    received = await receive_file(make_file(content, file_name="photo.docx"))

    assert received.content == content
    assert received.content_type == content_type
    assert received.page_count == 1


async def test_receive_file_refuses_another_kind_of_file_named_like_a_pdf() -> None:
    with pytest.raises(InputError, match="Only PDF, JPG and PNG files can be uploaded"):
        await receive_file(make_file(b"PK\x03\x04 a Word file", file_name="iqama.pdf"))


async def test_receive_file_refuses_an_empty_file() -> None:
    with pytest.raises(InputError, match="This file is empty"):
        await receive_file(make_file(b""))


async def test_receive_file_takes_a_photo_at_its_size_limit_and_refuses_one_byte_more() -> None:
    at_the_limit = PNG.ljust(MAX_PHOTO_BYTES, b"\0")

    received = await receive_file(make_file(at_the_limit))

    assert len(received.content) == MAX_PHOTO_BYTES
    with pytest.raises(InputError, match=f"photo is over {settings.photo_max_megabytes} MB"):
        await receive_file(make_file(at_the_limit + b"\0"))


async def test_receive_file_takes_a_pdf_at_the_size_limit_and_refuses_one_byte_more() -> None:
    at_the_limit = make_pdf().ljust(MAX_BYTES, b"\n")

    received = await receive_file(make_file(at_the_limit))

    assert len(received.content) == MAX_BYTES
    with pytest.raises(InputError, match=f"over {settings.upload_max_megabytes} MB"):
        await receive_file(make_file(at_the_limit + b"\0"))


async def test_receive_file_takes_a_pdf_at_the_page_limit_and_refuses_one_page_more() -> None:
    received = await receive_file(make_file(make_pdf(MAX_PAGES)))

    assert received.page_count == MAX_PAGES
    with pytest.raises(InputError, match=f"has {MAX_PAGES + 1} pages, and the most is {MAX_PAGES}"):
        await receive_file(make_file(make_pdf(MAX_PAGES + 1)))


async def test_receive_file_refuses_a_pdf_that_asks_for_a_password() -> None:
    with pytest.raises(InputError, match="This PDF has a password"):
        await receive_file(make_file(make_pdf(user_password="secret")))


async def test_receive_file_takes_a_pdf_that_is_only_protected_from_changes() -> None:
    received = await receive_file(make_file(make_pdf(owner_password="bank")))

    assert received.page_count == 1


@pytest.mark.parametrize(
    "content",
    [
        pytest.param(make_pdf()[:-40], id="cut off"),
        pytest.param(b"%PDF-1.7 and nothing after", id="only a first line"),
        pytest.param(make_pdf(pages=0), id="no pages"),
        pytest.param(
            make_pdf(owner_password="bank").replace(b"/Standard", b"/Specimen"),
            id="a kind of protection we can't read",
        ),
    ],
)
async def test_receive_file_refuses_a_pdf_that_cannot_be_opened(content: bytes) -> None:
    with pytest.raises(InputError, match="This PDF can't be opened"):
        await receive_file(make_file(content))
