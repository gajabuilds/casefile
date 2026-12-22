"""Settings every test shares, and the test database."""

import os
from collections.abc import AsyncIterator
from pathlib import Path

import pytest
from sqlalchemy import text
from sqlalchemy.engine import make_url
from sqlalchemy.ext.asyncio import AsyncEngine, create_async_engine
from sqlalchemy.pool import NullPool

from casefile.ai import client
from casefile.ai.tools.web import page_reader, web_search
from casefile.config import settings
from casefile.store import file_store
from casefile.store.database import connection
from casefile.store.file_store import LocalFileStore
from tests.fakes.model_client import FakeModelClient
from tests.fakes.page_reader import FakePageReader
from tests.fakes.web_search import FakeWebSearch

# Tests never send traces to a real backend, even inside the dev container where one is set.
os.environ.pop("OTEL_EXPORTER_OTLP_ENDPOINT", None)

# Tests use their own database beside the dev one, on the same Postgres, so they never touch it.
TEST_DATABASE = "casefile_engine_test"


@pytest.fixture(autouse=True)
def fake_model(monkeypatch: pytest.MonkeyPatch) -> FakeModelClient:
    """Swap the real model for a fake in every test, so no test ever calls a model or costs money.

    A test that needs the model gives it answers: fake_model.answers.append(...).
    """
    fake = FakeModelClient(answers=[])
    monkeypatch.setattr(client, "model_client", fake)
    return fake


@pytest.fixture(autouse=True)
def fake_search(monkeypatch: pytest.MonkeyPatch) -> FakeWebSearch:
    """Swap the real web search for a fake in every test, so no test ever reaches the web.

    A test that needs pages gives them: fake_search.pages.extend(...).
    """
    fake = FakeWebSearch(pages=[])
    monkeypatch.setattr(web_search, "search_client", fake)
    return fake


@pytest.fixture(autouse=True)
def fake_reader(monkeypatch: pytest.MonkeyPatch) -> FakePageReader:
    """Swap the real page reader for a fake in every test, so no test ever reaches the web.

    A test that needs a page read gives its text: fake_reader.texts[url] = make_page_text().
    """
    fake = FakePageReader()
    monkeypatch.setattr(page_reader, "reader_client", fake)
    return fake


@pytest.fixture(autouse=True)
def saved_files(monkeypatch: pytest.MonkeyPatch, tmp_path: Path) -> Path:
    """Keep every file a test saves in its own empty folder, never the engine's real one."""
    monkeypatch.setattr(file_store, "files", LocalFileStore(tmp_path))
    return tmp_path


@pytest.fixture
async def test_database(monkeypatch: pytest.MonkeyPatch) -> AsyncIterator[AsyncEngine]:
    """Point the store at the test database, with every table made fresh and empty for one test.

    A test that saves or reads records asks for it: pytest.mark.usefixtures("test_database").
    """
    await create_test_database()

    url = make_url(settings.database_url).set(database=TEST_DATABASE)
    # No pool: each test runs in its own event loop, and a pooled connection can't cross loops.
    engine = create_async_engine(url, poolclass=NullPool)
    monkeypatch.setattr(connection, "engine", engine)

    # Drop first too, in case an earlier run stopped before it could clean up.
    async with engine.begin() as database:
        await database.run_sync(connection.metadata.drop_all)
    await connection.create_tables()

    yield engine

    async with engine.begin() as database:
        await database.run_sync(connection.metadata.drop_all)
    await engine.dispose()


async def create_test_database() -> None:
    """Create the test database on the dev Postgres the first time it is needed."""
    # CREATE DATABASE can't run inside a transaction, and SQLAlchemy has no construct for it.
    engine = create_async_engine(
        settings.database_url,
        isolation_level="AUTOCOMMIT",
        poolclass=NullPool,
    )
    query = text("SELECT 1 FROM pg_database WHERE datname = :name")

    async with engine.connect() as database:
        is_created = await database.scalar(query, {"name": TEST_DATABASE})
        if is_created is None:
            await database.execute(text(f"CREATE DATABASE {TEST_DATABASE}"))

    await engine.dispose()
