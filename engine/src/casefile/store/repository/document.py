"""Saves and reads the documents customers upload. The files themselves are in the file store."""

from datetime import UTC, datetime
from uuid import uuid4

from sqlalchemy import insert, select, update

from casefile.case import DocumentCheck, DocumentStatus, Fact, NewDocument, UploadedDocument
from casefile.store.database import connection
from casefile.store.database.tables.documents import documents

CHECKING: DocumentStatus = "checking"
CHECK_FAILED: DocumentStatus = "check_failed"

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
    documents.c.status,
    documents.c.looks_like,
    documents.c.facts,
)


async def create_document(new_document: NewDocument) -> UploadedDocument:
    """Record a customer's upload, being checked, beside any earlier one of the same document."""
    document = UploadedDocument(
        **new_document.model_dump(),
        document_id=f"doc_{uuid4().hex}",
        uploaded_at=datetime.now(UTC),
        status=CHECKING,
    )
    row = {
        **new_document.model_dump(),
        "id": document.document_id,
        "uploaded_at": document.uploaded_at,
        "status": document.status,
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


async def save_document_check(document_id: str, check: DocumentCheck) -> None:
    """Save what Confirm document says about an upload."""
    save_check = update(documents).where(documents.c.id == document_id).values(check.model_dump())

    async with connection.engine.begin() as database:
        await database.execute(save_check)


async def save_facts(document_id: str, facts: list[Fact]) -> None:
    """Save the facts read from an upload."""
    rows = [fact.model_dump(mode="json") for fact in facts]
    save_read = update(documents).where(documents.c.id == document_id).values(facts=rows)

    async with connection.engine.begin() as database:
        await database.execute(save_read)


async def stop_unfinished_checks() -> None:
    """Mark checks a restart cut short as failed, so no customer waits on one forever."""
    stop_checks = (
        update(documents).where(documents.c.status == CHECKING).values(status=CHECK_FAILED)
    )

    async with connection.engine.begin() as database:
        await database.execute(stop_checks)
