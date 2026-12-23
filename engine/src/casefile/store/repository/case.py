"""Saves and reads cases: each customer going through an approved pipeline."""

from datetime import UTC, datetime
from uuid import uuid4

from sqlalchemy import insert, select

from casefile.case import Case, CaseStatus, NewCase
from casefile.errors import NotFoundError
from casefile.store.database import connection
from casefile.store.database.tables.cases import cases
from casefile.store.repository.document import list_documents

COLLECTING: CaseStatus = "collecting"

# Every column a Case is read from, under the names its fields have. Its documents are in their
# own table.
CASE_COLUMNS = (
    cases.c.id.label("case_id"),
    cases.c.pipeline_id,
    cases.c.customer_groups,
    cases.c.status,
    cases.c.created_at,
)


async def create_case(new_case: NewCase) -> Case:
    """Save a new case, collecting the customer's documents."""
    case = Case(
        **new_case.model_dump(),
        case_id=f"case_{uuid4().hex}",
        status=COLLECTING,
        created_at=datetime.now(UTC),
        documents=[],
    )
    row = {
        **new_case.model_dump(),
        "id": case.case_id,
        "status": case.status,
        "created_at": case.created_at,
    }

    async with connection.engine.begin() as database:
        await database.execute(insert(cases).values(row))

    return case


async def get_case(case_id: str) -> Case:
    """Return the case with this id and its documents, or raise NotFoundError."""
    query = select(*CASE_COLUMNS).where(cases.c.id == case_id)

    async with connection.engine.connect() as database:
        result = await database.execute(query)
        row = result.mappings().one_or_none()

    if row is None:
        message = f"case {case_id}: not found"
        raise NotFoundError(message)

    documents = await list_documents(case_id)
    return Case.model_validate({**row, "documents": documents})
