"""Saves and reads the documents customers upload. The files themselves are in the file store."""

from datetime import UTC, datetime
from uuid import uuid4

from sqlalchemy import insert, select

from casefile.case import NewDocument, UploadedDocument
from casefile.store.database import connection
from casefile.store.database.tables.documents import documents

# Every column an UploadedDocument is read from, under the names its fields have.
DOCUMENT_COLUMNS = (
    documents.c.id.label("document_id"),
    documents.c.case_id,
    documents.c.type,
    documents.c.file_name,
    documents.c.file_path,
    documents.c.content_type,
    documents.c.size_bytes,
    documents.c.page_count,
    documents.c.uploaded_at,
)


async def create_document(new_document: NewDocument) -> UploadedDocument:
    """Record a customer's upload, beside any earlier one of the same document."""
    document = UploadedDocument(
        **new_document.model_dump(),
        document_id=f"doc_{uuid4().hex}",
        uploaded_at=datetime.now(UTC),
    )
    row = {
        **new_document.model_dump(),
        "id": document.document_id,
        "uploaded_at": document.uploaded_at,
    }

    async with connection.engine.begin() as database:
        await database.execute(insert(documents).values(row))

    return document


async def list_documents(case_id: str) -> list[UploadedDocument]:
    """The newest upload of each document in the case."""
    oldest_first = (
        select(*DOCUMENT_COLUMNS)
        .where(documents.c.case_id == case_id)
        .order_by(documents.c.uploaded_at)
    )

    async with connection.engine.connect() as database:
        result = await database.execute(oldest_first)
        rows = result.mappings().all()

    # A later row of the same type takes the earlier one's place.
    newest: dict[str, UploadedDocument] = {}
    for row in rows:
        newest[row["type"]] = UploadedDocument.model_validate(dict(row))

    return list(newest.values())
