"""The pipelines table: each KYC process the admin set up, where it stands, and its rules."""

from sqlalchemy import JSON, Column, DateTime, String, Table

from casefile.store.database.connection import metadata

pipelines = Table(
    "pipelines",
    metadata,
    Column("id", String, primary_key=True),
    # What the admin asked for, as they gave it.
    Column("country", String, nullable=False),
    Column("customer", String, nullable=False),
    Column("product", String, nullable=False),
    Column("instruction", String, nullable=False),
    Column("status", String, nullable=False),
    Column("error_code", String, nullable=True),
    # What research found: the intent, the areas and their pages. Empty until it finishes.
    Column("research", JSON, nullable=True),
    # What step 6 drafted, with the admin's edits: the documents to collect, the rules, and the
    # requirements with none.
    Column("rule_set", JSON, nullable=True),
    Column("created_at", DateTime(timezone=True), nullable=False),
    # Empty until the admin approves the rules. From then on the row never changes.
    Column("approved_at", DateTime(timezone=True), nullable=True),
)
