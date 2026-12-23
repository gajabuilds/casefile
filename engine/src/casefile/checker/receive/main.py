"""Step 1, Receive request: accept a customer's file only if it passes File safety.

The file must be a PDF, JPG or PNG by its content, whatever its name says, and within the size
limit. A PDF must also open without a password and be within the page limit. Plain code, no AI.
Every InputError here is written for the customer to read.

A blurred photo or the wrong document passes: Confirm document, the step after this one, is for
those.
"""

import asyncio
from io import BytesIO

from fastapi import UploadFile
from pydantic import BaseModel, ConfigDict
from pypdf import PdfReader
from pypdf.errors import FileNotDecryptedError, PyPdfError

from casefile.case import ContentType
from casefile.config import settings
from casefile.errors import InputError

BYTES_PER_MEGABYTE = 1024 * 1024

# How each kind of file starts. A renamed file keeps its first bytes, so its name can't fool this.
FIRST_BYTES: dict[ContentType, bytes] = {
    "application/pdf": b"%PDF-",
    "image/jpeg": b"\xff\xd8\xff",
    "image/png": b"\x89PNG\r\n\x1a\n",
}

# What pypdf raises for a PDF it can't open: its own errors, NotImplementedError for a kind of
# protection it doesn't know, and the other two for some damaged files, found by trying many.
UNREADABLE_PDF_ERRORS = (PyPdfError, NotImplementedError, ValueError, AttributeError)

CANNOT_OPEN = "This PDF can't be opened. Save it again, or upload a photo of the document."


class ReceivedFile(BaseModel):
    """A file that passed File safety: its content, what kind it is, and how many pages it has."""

    model_config = ConfigDict(frozen=True, extra="forbid")

    content: bytes
    content_type: ContentType
    page_count: int


async def receive_file(file: UploadFile) -> ReceivedFile:
    """Return the customer's file, read and checked, or raise InputError saying what to fix."""
    content = await read_within_size_limit(file)
    content_type = find_content_type(content)

    # A photo is one page.
    if content_type != "application/pdf":
        ensure_within_photo_limit(content)
        return ReceivedFile(content=content, content_type=content_type, page_count=1)

    # Opening a PDF is slow work that blocks, so it runs in a thread.
    page_count = await asyncio.to_thread(count_pdf_pages, content)
    ensure_within_page_limit(page_count)

    return ReceivedFile(content=content, content_type=content_type, page_count=page_count)


async def read_within_size_limit(file: UploadFile) -> bytes:
    """The file's content, or InputError when it is empty or over the size limit."""
    max_bytes = settings.upload_max_megabytes * BYTES_PER_MEGABYTE

    # One byte past the limit is enough to know, without loading a huge file.
    content = await file.read(max_bytes + 1)

    if len(content) == 0:
        message = "This file is empty. Choose another one."
        raise InputError(message)

    if len(content) > max_bytes:
        message = f"This file is over {settings.upload_max_megabytes} MB. Upload a smaller one."
        raise InputError(message)

    return content


def ensure_within_photo_limit(content: bytes) -> None:
    """Raise InputError when a photo is bigger than the model can be sent."""
    if len(content) > settings.photo_max_megabytes * BYTES_PER_MEGABYTE:
        message = f"This photo is over {settings.photo_max_megabytes} MB. Upload a smaller one."
        raise InputError(message)


def find_content_type(content: bytes) -> ContentType:
    """What kind of file this is, by its first bytes, or InputError when it isn't one we read."""
    for content_type, first_bytes in FIRST_BYTES.items():
        if content.startswith(first_bytes):
            return content_type

    message = "Only PDF, JPG and PNG files can be uploaded."
    raise InputError(message)


def count_pdf_pages(content: bytes) -> int:
    """How many pages the PDF has, or InputError when it can't be opened."""
    try:
        page_count = len(PdfReader(BytesIO(content)).pages)
    except FileNotDecryptedError as error:
        message = "This PDF has a password. Save a copy without one, then upload that."
        raise InputError(message) from error
    except UNREADABLE_PDF_ERRORS as error:
        raise InputError(CANNOT_OPEN) from error

    if page_count == 0:
        raise InputError(CANNOT_OPEN)

    return page_count


def ensure_within_page_limit(page_count: int) -> None:
    """Raise InputError when the PDF has more pages than the steps after this one read."""
    if page_count > settings.upload_max_pages:
        message = (
            f"This PDF has {page_count} pages, and the most is {settings.upload_max_pages}. "
            "Upload only the pages asked for."
        )
        raise InputError(message)
