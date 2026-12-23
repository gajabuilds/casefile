"""Tests for the shared database connection."""

import pytest
from sqlalchemy import text
from sqlalchemy.exc import DBAPIError

from casefile.store.database import connection


async def test_a_failed_statement_does_not_show_its_values_in_the_error() -> None:
    # Dividing by zero fails any statement; the name stands in for a customer's data.
    failing = text("SELECT 1 / 0, CAST(:name AS text)")

    with pytest.raises(DBAPIError) as raised:
        async with connection.engine.connect() as database:
            await database.execute(failing, {"name": "Ahmed Samir Hassan"})
    # This engine keeps connections for later, and the next test runs in another event loop.
    await connection.engine.dispose()

    assert "division by zero" in str(raised.value)
    assert "Ahmed" not in str(raised.value)
