"""Files a customer might upload, made in memory: real PDFs, and the start of a JPG and a PNG.

Also what the model answers about a file that is the right one, whole and readable.
"""

from io import BytesIO

from fastapi import UploadFile
from pypdf import PdfWriter

from casefile.case import NewDocument
from casefile.checker.confirm_document.schema import DocumentVerdict

PAGE_SIZE = 200

# Only the first bytes: enough to say what kind of file it is, which is all step 1 looks at.
JPG = b"\xff\xd8\xff\xe0 specimen photo"
PNG = b"\x89PNG\r\n\x1a\n specimen photo"

RIGHT_DOCUMENT = DocumentVerdict(
    is_readable=True, is_right_document=True, is_complete=True, looks_like=0
)


def make_pdf(pages: int = 1, *, user_password: str = "", owner_password: str = "") -> bytes:
    """A PDF of blank pages.

    A user password is asked for to open it. An owner password only stops it being changed, as
    many banks set on their statements.
    """
    writer = PdfWriter()
    for _ in range(pages):
        writer.add_blank_page(width=PAGE_SIZE, height=PAGE_SIZE)

    if user_password or owner_password:
        writer.encrypt(user_password, owner_password or None, algorithm="AES-256")

    file = BytesIO()
    writer.write(file)
    return file.getvalue()


def make_file(content: bytes, file_name: str = "scan.pdf") -> UploadFile:
    """The content as FastAPI gives an uploaded file to a route."""
    return UploadFile(BytesIO(content), filename=file_name)


def make_new_document(case_id: str, document_type: str) -> NewDocument:
    """An upload that passed File safety, ready to be recorded. Its file isn't in the store."""
    return NewDocument(
        case_id=case_id,
        type=document_type,
        file_name="scan.pdf",
        file_path=f"uploads/{case_id}/specimen.pdf",
        content_type="application/pdf",
        size_bytes=1200,
        page_count=1,
    )
