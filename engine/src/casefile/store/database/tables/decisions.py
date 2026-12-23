"""The decisions table: the admin's final call on each case, and why."""

from sqlalchemy import Column, DateTime, ForeignKey, String, Table

from casefile.store.database.connection import metadata
from casefile.store.database.tables.cases import cases

decisions = Table(
    "decisions",
    metadata,
    Column("id", String, primary_key=True),
    # Unique: a case is decided once, and the decision never changes.
    Column("case_id", String, ForeignKey(cases.c.id), nullable=False, unique=True),
    Column("outcome", String, nullable=False),
    Column("reason", String, nullable=False),
    Column("decided_at", DateTime(timezone=True), nullable=False),
)
