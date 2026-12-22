"""Tests for the builder's entry points: setting up a pipeline, researching it, reviewing it."""

import pytest
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncEngine

from casefile.api.routes.builder.setup_pipeline.models import PipelineRequest
from casefile.api.routes.builder.update_sources.models import (
    ReviewedArea,
    UpdateSourcesRequest,
)
from casefile.builder import main as builder
from casefile.builder.receive.schema import ScopeVerdict
from casefile.errors import (
    ConflictError,
    ErrorCode,
    InputError,
    RequestRejectedError,
    SearchError,
)
from casefile.pipeline import Pipeline, Research
from casefile.store.database.tables.pipelines import pipelines
from casefile.store.repository.pipeline import (
    create_pipeline,
    get_pipeline,
    save_research,
    save_research_failure,
)
from tests.factories import (
    IDENTITY_PAGE,
    make_found_pages,
    make_picks,
    make_research,
    make_research_with_an_empty_area,
    make_search_plan,
)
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

# The admin's Edit request: the same KYC process, for companies instead of individuals.
CHANGED_REQUEST = REQUEST.model_copy(update={"customer": "company"})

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


async def test_start_research_goes_straight_to_research_when_the_words_are_unchanged(
    fake_model: FakeModelClient,
) -> None:
    failed = await make_failed_pipeline()
    background_tasks = FakeTaskRunner()

    restarted = await builder.start_research(failed.pipeline_id, REQUEST, background_tasks)

    assert restarted.status == "researching"
    assert restarted.error_code is None
    assert fake_model.questions == []
    assert len(background_tasks.tasks) == 1


async def test_start_research_checks_changed_words_at_step_1_then_saves_them(
    fake_model: FakeModelClient,
) -> None:
    failed = await make_failed_pipeline()
    fake_model.answers.append(IN_SCOPE)

    await builder.start_research(failed.pipeline_id, CHANGED_REQUEST, FakeTaskRunner())

    saved = await get_pipeline(failed.pipeline_id)
    assert [question.prompt.name for question in fake_model.questions] == ["receive"]
    assert saved.customer == "company"
    assert saved.status == "researching"


async def test_start_research_changes_nothing_when_step_1_rejects_the_changed_words(
    fake_model: FakeModelClient,
) -> None:
    failed = await make_failed_pipeline()
    fake_model.answers.append(OUT_OF_SCOPE)
    background_tasks = FakeTaskRunner()

    with pytest.raises(RequestRejectedError):
        await builder.start_research(failed.pipeline_id, CHANGED_REQUEST, background_tasks)

    assert await get_pipeline(failed.pipeline_id) == failed
    assert background_tasks.tasks == []


async def test_start_research_raises_conflict_while_the_research_still_runs(
    fake_model: FakeModelClient,
) -> None:
    researching = await create_pipeline(builder.new_pipeline_from(REQUEST))

    with pytest.raises(ConflictError):
        await builder.start_research(researching.pipeline_id, CHANGED_REQUEST, FakeTaskRunner())

    assert fake_model.questions == []


async def test_start_research_replaces_the_failure_with_what_research_finds(
    fake_model: FakeModelClient, fake_search: FakeWebSearchClient
) -> None:
    failed = await make_failed_pipeline()
    fake_search.pages.extend(make_found_pages())
    fake_model.answers.extend([make_search_plan(), make_picks()])
    background_tasks = FakeTaskRunner()

    await builder.start_research(failed.pipeline_id, REQUEST, background_tasks)
    await background_tasks.run_tasks()

    researched = await get_pipeline(failed.pipeline_id)
    assert researched.status == "sources_ready"
    assert researched.error_code is None


# Step 3: the admin keeps the identity page and adds an address page by its link.
REVIEW = UpdateSourcesRequest(
    summary="Onboard Saudi investors, checking who they are and where they live.",
    areas=[
        ReviewedArea(area="identity", source_urls=[IDENTITY_PAGE.url]),
        ReviewedArea(area="address", source_urls=["https://www.sama.gov.sa/en/address-rules"]),
    ],
)


async def test_update_sources_saves_the_admins_edits() -> None:
    ready = await make_ready_pipeline()

    reviewed = await builder.update_sources(ready.pipeline_id, REVIEW)

    saved = await get_pipeline(ready.pipeline_id)
    assert saved.research == reviewed
    assert saved.status == "sources_ready"
    assert saved.research is not None
    assert saved.research.intent.summary == REVIEW.summary
    assert saved.research.areas[1].sources[0].origin == "admin"


async def test_update_sources_raises_conflict_while_research_still_runs() -> None:
    researching = await create_pipeline(builder.new_pipeline_from(REQUEST))

    with pytest.raises(ConflictError, match="aren't waiting for review"):
        await builder.update_sources(researching.pipeline_id, REVIEW)


async def test_update_sources_raises_conflict_once_the_sources_are_confirmed() -> None:
    ready = await make_ready_pipeline(make_research())
    await builder.confirm_sources(ready.pipeline_id)

    with pytest.raises(ConflictError, match="aren't waiting for review"):
        await builder.update_sources(ready.pipeline_id, REVIEW)


async def test_confirm_sources_marks_them_confirmed_once_every_area_has_a_page() -> None:
    ready = await make_ready_pipeline()
    await builder.update_sources(ready.pipeline_id, REVIEW)

    confirmed = await builder.confirm_sources(ready.pipeline_id)

    assert confirmed.status == "sources_confirmed"
    assert await get_pipeline(ready.pipeline_id) == confirmed


async def test_confirm_sources_refuses_and_changes_nothing_while_an_area_has_no_page() -> None:
    ready = await make_ready_pipeline()

    with pytest.raises(InputError, match="address has no page"):
        await builder.confirm_sources(ready.pipeline_id)

    assert await get_pipeline(ready.pipeline_id) == ready


async def make_ready_pipeline(research: Research | None = None) -> Pipeline:
    """A saved pipeline for REQUEST, its sources waiting for review: by default, one area empty."""
    pipeline = await create_pipeline(builder.new_pipeline_from(REQUEST))
    found = research or make_research_with_an_empty_area()
    await save_research(pipeline.pipeline_id, found)
    return await get_pipeline(pipeline.pipeline_id)


async def make_failed_pipeline() -> Pipeline:
    """A saved pipeline for REQUEST whose research failed because the web search was down."""
    pipeline = await create_pipeline(builder.new_pipeline_from(REQUEST))
    await save_research_failure(pipeline.pipeline_id, ErrorCode.SEARCH_UNAVAILABLE)
    return await get_pipeline(pipeline.pipeline_id)


async def set_up_and_research() -> Pipeline:
    """Set up a pipeline, run its background research, and return where it stands after."""
    background_tasks = FakeTaskRunner()
    pipeline = await builder.setup_pipeline(REQUEST, background_tasks)

    await background_tasks.run_tasks()

    return await get_pipeline(pipeline.pipeline_id)
