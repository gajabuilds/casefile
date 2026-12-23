"""Saves and reads cases: each customer going through an approved pipeline."""

from collections.abc import Mapping, Sequence
from datetime import UTC, datetime
from uuid import uuid4

from sqlalchemy import insert, select, update

from casefile.case import (
    Case,
    CaseStatus,
    CaseSummary,
    Decision,
    DecisionOutcome,
    Finding,
    NewCase,
)
from casefile.errors import ConflictError, ErrorCode, NotFoundError
from casefile.store.database import connection
from casefile.store.database.tables.cases import cases
from casefile.store.database.tables.pipelines import pipelines
from casefile.store.repository.decision import add_decision, find_decision
from casefile.store.repository.document import list_documents
from casefile.store.repository.finding import add_findings, list_findings

COLLECTING: CaseStatus = "collecting"
CHECKING: CaseStatus = "checking"
NEEDS_FIX: CaseStatus = "needs_fix"
IN_REVIEW: CaseStatus = "in_review"

# Every column a Case is read from, under the names its fields have. Its documents, findings and
# decision are in their own tables.
CASE_COLUMNS = (
    cases.c.id.label("case_id"),
    cases.c.pipeline_id,
    cases.c.customer_groups,
    cases.c.status,
    cases.c.error_code,
    cases.c.created_at,
)


async def create_case(new_case: NewCase) -> Case:
    """Save a new case, collecting the customer's documents."""
    case = Case(
        **new_case.model_dump(),
        case_id=f"case_{uuid4().hex}",
        status=COLLECTING,
        error_code=None,
        created_at=datetime.now(UTC),
        documents=[],
        findings=[],
        decision=None,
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
    """Return the case with this id and all that is saved on it, or raise NotFoundError."""
    query = select(*CASE_COLUMNS).where(cases.c.id == case_id)

    async with connection.engine.connect() as database:
        result = await database.execute(query)
        row = result.mappings().one_or_none()

    if row is None:
        message = f"case {case_id}: not found"
        raise NotFoundError(message)

    documents = await list_documents(case_id)
    findings = await list_findings(case_id)
    decision = await find_decision(case_id)
    return Case.model_validate(
        {**row, "documents": documents, "findings": findings, "decision": decision}
    )


async def get_cases() -> list[CaseSummary]:
    """Return every case, newest first, with what its pipeline is for."""
    query = (
        select(
            cases.c.id.label("case_id"),
            pipelines.c.country,
            pipelines.c.product,
            cases.c.customer_groups,
            cases.c.status,
            cases.c.created_at,
        )
        .join_from(cases, pipelines)
        .order_by(cases.c.created_at.desc())
    )

    async with connection.engine.connect() as database:
        result = await database.execute(query)
        rows = result.mappings().all()

    return [CaseSummary.model_validate(dict(row)) for row in rows]


async def mark_checking(case_id: str) -> Case:
    """Mark the case submitted, being checked, and clear why an earlier check stopped.

    Raises ConflictError unless the customer had it. Checking and changing in one statement means
    two clicks at once can't both start the work.
    """
    submit = (
        update(cases)
        .where(cases.c.id == case_id, cases.c.status.in_([COLLECTING, NEEDS_FIX]))
        .values(status=CHECKING, error_code=None)
        .returning(cases.c.id)
    )

    async with connection.engine.begin() as database:
        result = await database.execute(submit)
        is_submitted = result.scalar_one_or_none() is not None

    if not is_submitted:
        message = f"case {case_id}: its documents were already submitted"
        raise ConflictError(message)

    return await get_case(case_id)


async def finish_check(case_id: str, findings: Sequence[Finding], status: CaseStatus) -> None:
    """Save what the rules found, and where the case goes next, both or neither."""
    move_on = update(cases).where(cases.c.id == case_id).values(status=status)

    async with connection.engine.begin() as database:
        await add_findings(database, case_id, findings)
        await database.execute(move_on)


async def save_decision(case_id: str, outcome: DecisionOutcome, reason: str) -> Decision:
    """Save the admin's decision, and close the case with it, both or neither.

    Raises ConflictError unless the case waits for the admin. Checking and changing in one
    statement means two clicks at once can't both decide.
    """
    decision = Decision(
        decision_id=f"dec_{uuid4().hex}",
        outcome=outcome,
        reason=reason,
        decided_at=datetime.now(UTC),
    )
    close = (
        update(cases)
        .where(cases.c.id == case_id, cases.c.status == IN_REVIEW)
        .values(status=outcome)
        .returning(cases.c.id)
    )

    async with connection.engine.begin() as database:
        result = await database.execute(close)

        if result.scalar_one_or_none() is None:
            message = f"case {case_id}: it isn't waiting for a decision"
            raise ConflictError(message)

        await add_decision(database, case_id, decision)

    return decision


async def return_check_failure(case_id: str, error_code: ErrorCode) -> None:
    """Hand the documents back to the customer, with why the check didn't finish."""
    await _update_case(case_id, {"status": COLLECTING, "error_code": error_code})


async def stop_unfinished_cases() -> None:
    """Hand back the cases a restart cut short, so no customer waits on one forever."""
    stop_cases = (
        update(cases)
        .where(cases.c.status == CHECKING)
        .values(status=COLLECTING, error_code=ErrorCode.INTERRUPTED)
    )

    async with connection.engine.begin() as database:
        await database.execute(stop_cases)


async def _update_case(case_id: str, values: Mapping[str, object]) -> None:
    """Change some of a case's columns."""
    async with connection.engine.begin() as database:
        await database.execute(update(cases).where(cases.c.id == case_id).values(values))
