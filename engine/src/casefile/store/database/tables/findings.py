"""The findings table: what each rule said about a case, every time its rules were checked."""

from sqlalchemy import JSON, Column, DateTime, ForeignKey, Integer, String, Table

from casefile.store.database.connection import metadata
from casefile.store.database.tables.cases import cases

findings = Table(
    "findings",
    metadata,
    Column("id", String, primary_key=True),
    Column("case_id", String, ForeignKey(cases.c.id), nullable=False),
    # Which check of the case it is from, counted from 1. The latest counts, and the earlier ones
    # stay, so what the customer was asked to fix can always be looked at again.
    Column("check_number", Integer, nullable=False),
    # Its place in the check, from 0: findings are read back in the order the rules are listed.
    Column("position", Integer, nullable=False),
    # The rule's id in the pipeline's rule set.
    Column("rule_id", String, nullable=False),
    Column("status", String, nullable=False),
    Column("message", String, nullable=False),
    # Each document the rule read, with the page and exact words of its fact.
    Column("evidence", JSON, nullable=False),
    Column("created_at", DateTime(timezone=True), nullable=False),
)
