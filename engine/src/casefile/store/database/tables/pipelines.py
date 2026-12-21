"""The pipelines table: each KYC process the admin set up, and where its research stands."""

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
    Column("created_at", DateTime(timezone=True), nullable=False),
)
