"""Saves and reads findings: what each rule said about a case."""

from collections.abc import Sequence
from datetime import UTC, datetime
from uuid import uuid4

from sqlalchemy import Select, func, insert, select
from sqlalchemy.ext.asyncio import AsyncConnection

from casefile.case import Finding
from casefile.store.database import connection
from casefile.store.database.tables.findings import findings


async def add_findings(
    database: AsyncConnection, case_id: str, new_findings: Sequence[Finding]
) -> None:
    """Save one check's findings, numbered after the case's last check.

    It works inside the caller's transaction, so the case's status changes with them or not at all.
    """
    result = await database.execute(last_check_number(case_id))
    last_check = result.scalar_one() or 0
    created_at = datetime.now(UTC)

    rows = [
        {
            **finding.model_dump(mode="json"),
            "id": f"fnd_{uuid4().hex}",
            "case_id": case_id,
            "check_number": last_check + 1,
            "position": position,
            "created_at": created_at,
        }
        for position, finding in enumerate(new_findings)
    ]

    if rows:
        await database.execute(insert(findings), rows)


async def list_findings(case_id: str) -> list[Finding]:
    """The findings of the case's last check, in the order its rules are listed."""
    query = (
        select(findings.c.rule_id, findings.c.status, findings.c.message, findings.c.evidence)
        .where(findings.c.case_id == case_id)
        .where(findings.c.check_number == last_check_number(case_id).scalar_subquery())
        .order_by(findings.c.position)
    )

    async with connection.engine.connect() as database:
        result = await database.execute(query)
        rows = result.mappings().all()

    return [Finding.model_validate(dict(row)) for row in rows]


def last_check_number(case_id: str) -> Select[int | None]:
    """The query for the number of the case's last check: none before the first."""
    return select(func.max(findings.c.check_number)).where(findings.c.case_id == case_id)
