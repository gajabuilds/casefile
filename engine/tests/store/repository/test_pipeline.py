"""Tests for the pipeline repository: saving pipelines, and where their research stands."""

import pytest
from sqlalchemy import update

from casefile.errors import ConflictError, ErrorCode, NotFoundError
from casefile.pipeline import NewPipeline
from casefile.store.database import connection
from casefile.store.database.tables.pipelines import pipelines
from casefile.store.repository.pipeline import (
    create_pipeline,
    fail_unfinished_research,
    get_pipeline,
    get_pipelines,
    mark_sources_confirmed,
    restart_research,
    save_research,
    save_research_failure,
    save_reviewed_research,
)
from tests.factories import make_research, make_research_with_an_empty_area

pytestmark = pytest.mark.usefixtures("test_database")

# Leaves out the quote of every page in every area, when a research record is dumped.
EVERY_QUOTE = {"areas": {"__all__": {"sources": {"__all__": {"quote"}}}}}

NEW_PIPELINE = NewPipeline(
    country="SA",
    customer="individual",
    product="investment account",
    instruction="Onboard Saudi investors with identity checks.",
)


async def test_create_pipeline_returns_a_researching_pipeline_when_saved() -> None:
    pipeline = await create_pipeline(NEW_PIPELINE)

    assert pipeline.pipeline_id.startswith("pip_")
    assert pipeline.status == "researching"
    assert pipeline.error_code is None
    assert pipeline.research is None


async def test_get_pipeline_returns_the_pipeline_as_it_was_created() -> None:
    created = await create_pipeline(NEW_PIPELINE)

    fetched = await get_pipeline(created.pipeline_id)

    assert fetched == created


async def test_get_pipelines_returns_every_pipeline_newest_first() -> None:
    older = await create_pipeline(NEW_PIPELINE)
    newer = await create_pipeline(NEW_PIPELINE)

    listed = await get_pipelines()

    assert listed == [newer, older]


async def test_get_pipelines_returns_an_empty_list_when_none_is_saved() -> None:
    listed = await get_pipelines()

    assert listed == []


async def test_restart_research_saves_the_new_words_and_clears_the_old_research() -> None:
    created = await create_pipeline(NEW_PIPELINE)
    await save_research(created.pipeline_id, make_research())
    changed = NEW_PIPELINE.model_copy(update={"customer": "company"})

    restarted = await restart_research(created.pipeline_id, changed)

    assert restarted.customer == "company"
    assert restarted.status == "researching"
    assert restarted.research is None
    assert restarted.created_at == created.created_at
    assert await get_pipeline(created.pipeline_id) == restarted


async def test_restart_research_clears_the_error_code_of_a_failed_research() -> None:
    created = await create_pipeline(NEW_PIPELINE)
    await save_research_failure(created.pipeline_id, ErrorCode.SEARCH_UNAVAILABLE)

    restarted = await restart_research(created.pipeline_id, NEW_PIPELINE)

    assert restarted.error_code is None


async def test_restart_research_raises_conflict_while_the_research_still_runs() -> None:
    created = await create_pipeline(NEW_PIPELINE)

    with pytest.raises(ConflictError):
        await restart_research(created.pipeline_id, NEW_PIPELINE)


async def test_get_pipeline_raises_not_found_when_no_pipeline_has_the_id() -> None:
    with pytest.raises(NotFoundError):
        await get_pipeline("pip_missing")


async def test_save_research_marks_the_sources_ready_when_research_finishes() -> None:
    created = await create_pipeline(NEW_PIPELINE)

    await save_research(created.pipeline_id, make_research())

    fetched = await get_pipeline(created.pipeline_id)
    assert fetched.status == "sources_ready"
    assert fetched.error_code is None


async def test_get_pipeline_returns_what_research_found_once_it_is_saved() -> None:
    created = await create_pipeline(NEW_PIPELINE)
    research = make_research()

    await save_research(created.pipeline_id, research)

    fetched = await get_pipeline(created.pipeline_id)
    assert fetched.research == research


async def test_get_pipeline_reads_research_saved_before_pages_had_quotes() -> None:
    created = await create_pipeline(NEW_PIPELINE)
    saved_without_quotes = make_research().model_dump(mode="json", exclude=EVERY_QUOTE)

    # Written straight to the table, as research was saved before pages had a quote.
    statement = (
        update(pipelines)
        .where(pipelines.c.id == created.pipeline_id)
        .values(status="sources_ready", research=saved_without_quotes)
    )
    async with connection.engine.begin() as database:
        await database.execute(statement)

    fetched = await get_pipeline(created.pipeline_id)

    assert fetched.research is not None
    assert fetched.research.areas[0].sources[0].quote is None


async def test_save_research_failure_marks_the_pipeline_failed_with_the_code() -> None:
    created = await create_pipeline(NEW_PIPELINE)

    await save_research_failure(created.pipeline_id, ErrorCode.AI_UNAVAILABLE)

    fetched = await get_pipeline(created.pipeline_id)
    assert fetched.status == "failed"
    assert fetched.error_code == ErrorCode.AI_UNAVAILABLE


async def test_fail_unfinished_research_marks_researching_pipelines_interrupted() -> None:
    created = await create_pipeline(NEW_PIPELINE)

    await fail_unfinished_research()

    fetched = await get_pipeline(created.pipeline_id)
    assert fetched.status == "failed"
    assert fetched.error_code == ErrorCode.INTERRUPTED


async def test_fail_unfinished_research_leaves_finished_research_alone() -> None:
    created = await create_pipeline(NEW_PIPELINE)
    await save_research(created.pipeline_id, make_research())

    await fail_unfinished_research()

    fetched = await get_pipeline(created.pipeline_id)
    assert fetched.status == "sources_ready"


async def test_save_reviewed_research_saves_it_while_the_sources_wait_for_review() -> None:
    pipeline = await create_pipeline(NEW_PIPELINE)
    await save_research(pipeline.pipeline_id, make_research_with_an_empty_area())

    saved = await save_reviewed_research(pipeline.pipeline_id, make_research())

    assert saved.research == make_research()
    assert saved.status == "sources_ready"
    assert await get_pipeline(pipeline.pipeline_id) == saved


async def test_save_reviewed_research_raises_conflict_while_research_still_runs() -> None:
    pipeline = await create_pipeline(NEW_PIPELINE)

    with pytest.raises(ConflictError):
        await save_reviewed_research(pipeline.pipeline_id, make_research())


async def test_mark_sources_confirmed_confirms_sources_waiting_for_review() -> None:
    pipeline = await create_pipeline(NEW_PIPELINE)
    await save_research(pipeline.pipeline_id, make_research())

    confirmed = await mark_sources_confirmed(pipeline.pipeline_id)

    assert confirmed.status == "sources_confirmed"
    assert confirmed.research == make_research()


async def test_mark_sources_confirmed_raises_conflict_once_they_are_confirmed() -> None:
    pipeline = await create_pipeline(NEW_PIPELINE)
    await save_research(pipeline.pipeline_id, make_research())
    await mark_sources_confirmed(pipeline.pipeline_id)

    with pytest.raises(ConflictError):
        await mark_sources_confirmed(pipeline.pipeline_id)
