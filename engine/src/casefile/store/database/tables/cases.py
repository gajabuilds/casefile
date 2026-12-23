"""The cases table: each customer going through an approved pipeline, and where they stand."""

from sqlalchemy import JSON, Column, DateTime, ForeignKey, String, Table

from casefile.store.database.connection import metadata
from casefile.store.database.tables.pipelines import pipelines

cases = Table(
    "cases",
    metadata,
    Column("id", String, primary_key=True),
    # A case stays on the pipeline it started with. An approved pipeline never changes, so
    # neither do the rules the case is checked against.
    Column("pipeline_id", String, ForeignKey(pipelines.c.id), nullable=False),
    # Which of the pipeline's kinds of customer this one is, as a list of its documents' words.
    Column("customer_groups", JSON, nullable=False),
    Column("status", String, nullable=False),
    # Why the last check didn't finish; empty when none failed.
    Column("error_code", String),
    Column("created_at", DateTime(timezone=True), nullable=False),
)
