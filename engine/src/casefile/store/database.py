"""The connection to Postgres, shared by every store module."""

from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.ext.asyncio import AsyncEngine, create_async_engine

from casefile.config import settings

# One pool for the whole process. pool_pre_ping drops connections that Postgres closed.
engine: AsyncEngine = create_async_engine(settings.database_url, pool_pre_ping=True)


async def is_database_reachable() -> bool:
    """Return whether Postgres answers a trivial query."""
    try:
        async with engine.connect() as connection:
            await connection.execute(text("SELECT 1"))
    # OSError when the host can't be reached; SQLAlchemyError when it refuses or fails the query.
    except (OSError, SQLAlchemyError):
        return False

    return True
