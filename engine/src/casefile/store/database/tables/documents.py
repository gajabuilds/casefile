"""The documents table: every file a customer uploaded, and where the file store keeps it."""

from sqlalchemy import JSON, Column, DateTime, ForeignKey, Integer, String, Table

from casefile.store.database.connection import metadata
from casefile.store.database.tables.cases import cases

documents = Table(
    "documents",
    metadata,
    Column("id", String, primary_key=True),
    Column("case_id", String, ForeignKey(cases.c.id), nullable=False),
    # Which of the pipeline's documents it is, by name. A type can have several rows: the newest
    # counts, and the older ones stay, so what was once checked can always be looked at again.
    Column("type", String, nullable=False),
    # What the customer called the file, only to show it back to them.
    Column("file_name", String, nullable=False),
    Column("file_path", String, nullable=False),
    Column("content_type", String, nullable=False),
    Column("size_bytes", Integer, nullable=False),
    Column("page_count", Integer, nullable=False),
    Column("uploaded_at", DateTime(timezone=True), nullable=False),
    # Where Confirm document stands on it, and which other document a wrong one looks like.
    Column("status", String, nullable=False),
    Column("looks_like", String),
    # The facts the rules need, as read from it: empty until the customer submits.
    Column("facts", JSON),
)
