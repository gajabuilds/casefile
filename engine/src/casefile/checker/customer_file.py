"""Opens a customer's upload for the steps that read it: the file for the model, its text for code.

Both Confirm document and Extract facts send the file itself to the model. Extract facts also
needs each page's text, to check that the words the model quotes are really there.
"""

import asyncio
from io import BytesIO

from pypdf import PdfReader, PdfWriter

from casefile.case import UploadedDocument
from casefile.store import file_store

PDF = "application/pdf"


async def read_file(document: UploadedDocument) -> bytes:
    """The customer's file, ready for the model: a protected PDF as an open copy."""
    content = await file_store.files.read_bytes(document.file_path)

    if document.content_type != PDF:
        return content

    # Opening a PDF is slow work that blocks, so it runs in a thread.
    return await asyncio.to_thread(open_copy, content)


def open_copy(pdf: bytes) -> bytes:
    """The PDF without its protection, or as it is when it has none.

    Many banks lock a statement against changes. It opens without a password, so File safety
    accepts it, but Claude reads no protected PDF. The customer's own file stays as it was.
    """
    reader = PdfReader(BytesIO(pdf))
    if not reader.is_encrypted:
        return pdf

    copy = BytesIO()
    PdfWriter(clone_from=reader).write(copy)
    return copy.getvalue()


async def read_page_texts(document: UploadedDocument, content: bytes) -> list[str]:
    """The text of each page, in order. A photo is one page, and code can read no text on it."""
    if document.content_type != PDF:
        return [""]

    return await asyncio.to_thread(texts_in_pdf, content)


def texts_in_pdf(pdf: bytes) -> list[str]:
    """Each page's text. A scanned page is a picture, so its text is empty."""
    reader = PdfReader(BytesIO(pdf))
    return [page.extract_text() for page in reader.pages]
