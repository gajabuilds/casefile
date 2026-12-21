"""Tests for the pipeline repository: saving pipelines, and where their research stands."""

import pytest

from casefile.errors import ErrorCode, NotFoundError
from casefile.pipeline import NewPipeline
from casefile.store.repository.pipeline import (
    create_pipeline,
    fail_unfinished_research,
    get_pipeline,
    save_research,
    save_research_failure,
)
from tests.factories import make_research

pytestmark = pytest.mark.usefixtures("test_database")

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
