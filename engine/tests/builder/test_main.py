"""Tests for the builder's entry points: setting up a pipeline, then researching it."""

import pytest
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncEngine

from casefile.api.routes.builder.setup_pipeline.models import PipelineRequest
from casefile.builder import main as builder
from casefile.builder.receive.schema import ScopeVerdict
from casefile.errors import ErrorCode, RequestRejectedError, SearchError
from casefile.pipeline import Pipeline
from casefile.store.database.tables.pipelines import pipelines
from casefile.store.repository.pipeline import get_pipeline
from tests.factories import make_found_pages, make_picks, make_search_plan
from tests.fakes.model_client import FakeModelClient
from tests.fakes.task_runner import FakeTaskRunner
from tests.fakes.web_search import FakeWebSearchClient

pytestmark = pytest.mark.usefixtures("test_database")

REQUEST = PipelineRequest(
    country="SA",
    customer="individual",
    product="investment account",
    instruction="Onboard Saudi investors with identity checks.",
)

IN_SCOPE = ScopeVerdict(reason="KYC.", in_scope=True)
OUT_OF_SCOPE = ScopeVerdict(reason="Not KYC.", in_scope=False)


async def test_setup_pipeline_returns_a_researching_pipeline_when_the_request_is_kyc(
    fake_model: FakeModelClient,
) -> None:
    fake_model.answers.append(IN_SCOPE)

    pipeline = await builder.setup_pipeline(REQUEST, FakeTaskRunner())

    assert pipeline.pipeline_id.startswith("pip_")
    assert pipeline.status == "researching"


async def test_setup_pipeline_saves_the_pipeline_when_the_request_is_kyc(
    fake_model: FakeModelClient,
) -> None:
    fake_model.answers.append(IN_SCOPE)

    pipeline = await builder.setup_pipeline(REQUEST, FakeTaskRunner())

    assert await get_pipeline(pipeline.pipeline_id) == pipeline


async def test_setup_pipeline_starts_research_in_the_background_when_the_request_is_kyc(
    fake_model: FakeModelClient, fake_search: FakeWebSearchClient
) -> None:
    fake_model.answers.append(IN_SCOPE)
    background_tasks = FakeTaskRunner()

    await builder.setup_pipeline(REQUEST, background_tasks)

    assert len(background_tasks.tasks) == 1
    assert len(fake_model.questions) == 1
    assert fake_search.searches == []


async def test_setup_pipeline_rejects_with_the_reason_when_the_request_is_not_kyc(
    fake_model: FakeModelClient,
) -> None:
    fake_model.answers.append(OUT_OF_SCOPE)

    with pytest.raises(RequestRejectedError) as rejected:
        await builder.setup_pipeline(REQUEST, FakeTaskRunner())

    assert rejected.value.reason == "Not KYC."


async def test_setup_pipeline_saves_and_starts_nothing_when_the_request_is_not_kyc(
    fake_model: FakeModelClient, test_database: AsyncEngine
) -> None:
    fake_model.answers.append(OUT_OF_SCOPE)
    background_tasks = FakeTaskRunner()

    with pytest.raises(RequestRejectedError):
        await builder.setup_pipeline(REQUEST, background_tasks)

    async with test_database.connect() as database:
        count = await database.scalar(select(func.count()).select_from(pipelines))
    assert count == 0
    assert background_tasks.tasks == []


async def test_research_marks_the_sources_ready_when_it_finds_pages(
    fake_model: FakeModelClient, fake_search: FakeWebSearchClient
) -> None:
    fake_search.pages.extend(make_found_pages())
    fake_model.answers.extend([IN_SCOPE, make_search_plan(), make_picks()])

    pipeline = await set_up_and_research()

    assert pipeline.status == "sources_ready"


async def test_research_saves_ai_unavailable_when_the_model_leaves_a_gap(
    fake_model: FakeModelClient,
) -> None:
    incomplete = make_search_plan(empty_areas=("income",))
    fake_model.answers.extend([IN_SCOPE, incomplete, incomplete])

    pipeline = await set_up_and_research()

    assert pipeline.status == "failed"
    assert pipeline.error_code == ErrorCode.AI_UNAVAILABLE


async def test_research_saves_search_unavailable_when_the_web_search_fails(
    fake_model: FakeModelClient, fake_search: FakeWebSearchClient
) -> None:
    fake_search.error = SearchError("the web search failed")
    fake_model.answers.extend([IN_SCOPE, make_search_plan()])

    pipeline = await set_up_and_research()

    assert pipeline.status == "failed"
    assert pipeline.error_code == ErrorCode.SEARCH_UNAVAILABLE


async def test_research_saves_engine_error_and_raises_when_a_bug_stops_it(
    fake_model: FakeModelClient,
) -> None:
    # No answer left for the plan: the fake raises IndexError, standing in for any bug.
    fake_model.answers.append(IN_SCOPE)
    background_tasks = FakeTaskRunner()
    pipeline = await builder.setup_pipeline(REQUEST, background_tasks)

    with pytest.raises(IndexError):
        await background_tasks.run_tasks()

    researched = await get_pipeline(pipeline.pipeline_id)
    assert researched.status == "failed"
    assert researched.error_code == ErrorCode.ENGINE_ERROR


async def set_up_and_research() -> Pipeline:
    """Set up a pipeline, run its background research, and return where it stands after."""
    background_tasks = FakeTaskRunner()
    pipeline = await builder.setup_pipeline(REQUEST, background_tasks)

    await background_tasks.run_tasks()

    return await get_pipeline(pipeline.pipeline_id)
