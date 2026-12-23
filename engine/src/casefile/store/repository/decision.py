"""Saves and reads decisions: the admin's final call on each case."""

from sqlalchemy import insert, select
from sqlalchemy.ext.asyncio import AsyncConnection

from casefile.case import Decision
from casefile.store.database import connection
from casefile.store.database.tables.decisions import decisions


async def add_decision(database: AsyncConnection, case_id: str, decision: Decision) -> None:
    """Save the decision on a case.

    It works inside the caller's transaction, so the case's status changes with it or not at all.
    """
    row = {
        "id": decision.decision_id,
        "case_id": case_id,
        "outcome": decision.outcome,
        "reason": decision.reason,
        "decided_at": decision.decided_at,
    }
    await database.execute(insert(decisions).values(row))


async def find_decision(case_id: str) -> Decision | None:
    """The decision on this case, or None until the admin decides."""
    query = select(
        decisions.c.id.label("decision_id"),
        decisions.c.outcome,
        decisions.c.reason,
        decisions.c.decided_at,
    ).where(decisions.c.case_id == case_id)

    async with connection.engine.connect() as database:
        result = await database.execute(query)
        row = result.mappings().one_or_none()

    return None if row is None else Decision.model_validate(dict(row))
