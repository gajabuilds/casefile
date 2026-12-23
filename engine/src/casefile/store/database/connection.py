"""The connection to Postgres, shared by every store module."""

from sqlalchemy import MetaData, text
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.ext.asyncio import AsyncEngine, create_async_engine

from casefile.config import settings

# One pool for the whole process. pool_pre_ping drops connections that Postgres closed.
# hide_parameters keeps the values out of an error's message, which is logged: they can be a
# customer's name or date of birth.
engine: AsyncEngine = create_async_engine(
    settings.database_url, pool_pre_ping=True, hide_parameters=True
)

# Each module in tables/ adds its table here when it is imported, so create_tables() makes them all.
metadata = MetaData()


async def create_tables() -> None:
    """Create each imported table that doesn't exist yet. Made on start, with no migrations."""
    async with engine.begin() as connection:
        await connection.run_sync(metadata.create_all)


async def is_database_reachable() -> bool:
    """Return whether Postgres answers a trivial query."""
    try:
        async with engine.connect() as connection:
            await connection.execute(text("SELECT 1"))
    # OSError when the host can't be reached; SQLAlchemyError when it refuses or fails the query.
    except (OSError, SQLAlchemyError):
        return False

    return True
