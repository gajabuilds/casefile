"""Tests for the builder's entry points, from setting a pipeline up to approving it."""

import pytest
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncEngine

from casefile.api.routes.builder.setup_pipeline.models import PipelineRequest
from casefile.api.routes.builder.update_rules.models import EditedRule, UpdateRulesRequest
from casefile.api.routes.builder.update_sources.models import (
    ReviewedArea,
    UpdateSourcesRequest,
)
from casefile.builder import main as builder
from casefile.builder.extract_requirements.schema import FoundRequirements
from casefile.builder.receive.schema import ScopeVerdict
from casefile.builder.reflect.main import GAP_DETAIL, GAP_NOTE
from casefile.errors import (
    AIError,
    ConflictError,
    ErrorCode,
    InputError,
    RequestRejectedError,
    SearchError,
)
from casefile.pipeline import Pipeline, Research, ReviewNote
from casefile.store.database.tables.pipelines import pipelines
from casefile.store.repository.pipeline import (
    create_pipeline,
    get_pipeline,
    mark_extracting,
    return_drafting_failure,
    save_requirements,
    save_research,
    save_research_failure,
)
from tests.factories import (
    IDENTITY_PAGE,
    make_draft,
    make_drafted_rule,
    make_flags,
    make_found_pages,
    make_found_requirements,
    make_page_text,
    make_picks,
    make_requirement,
    make_research,
    make_research_with_an_empty_area,
    make_rule,
    make_rule_page_text,
    make_search_plan,
)
from tests.fakes.model_client import FakeModelClient
from tests.fakes.page_reader import FakePageReader
from tests.fakes.task_runner import FakeTaskRunner
from tests.fakes.web_search import FakeWebSearch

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
    fake_model: FakeModelClient, fake_search: FakeWebSearch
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
    fake_model: FakeModelClient, fake_search: FakeWebSearch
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
    fake_model: FakeModelClient, fake_search: FakeWebSearch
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
    fake_model: FakeModelClient, fake_search: FakeWebSearch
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


# The page the admin adds for address, by its link, at review.
ADDED_URL = "https://www.sama.gov.sa/en/address-rules"

# The admin's review: they keep the identity page and add an address page by its link.
REVIEW = UpdateSourcesRequest(
    summary="Onboard Saudi investors, checking who they are and where they live.",
    areas=[
        ReviewedArea(area="identity", source_urls=[IDENTITY_PAGE.url]),
        ReviewedArea(area="address", source_urls=[ADDED_URL]),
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


async def test_update_sources_raises_conflict_while_the_pages_are_saving() -> None:
    ready = await make_ready_pipeline(make_research())
    await builder.confirm_sources(ready.pipeline_id, FakeTaskRunner())

    with pytest.raises(ConflictError, match="aren't waiting for review"):
        await builder.update_sources(ready.pipeline_id, REVIEW)


async def test_confirm_sources_marks_the_pages_saving_and_starts_saving_them() -> None:
    ready = await make_ready_pipeline()
    await builder.update_sources(ready.pipeline_id, REVIEW)
    background_tasks = FakeTaskRunner()

    saving = await builder.confirm_sources(ready.pipeline_id, background_tasks)

    assert saving.status == "saving_pages"
    assert await get_pipeline(ready.pipeline_id) == saving
    assert len(background_tasks.tasks) == 1


async def test_confirm_sources_refuses_and_changes_nothing_while_an_area_has_no_page() -> None:
    ready = await make_ready_pipeline()
    background_tasks = FakeTaskRunner()

    with pytest.raises(InputError, match="address has no page"):
        await builder.confirm_sources(ready.pipeline_id, background_tasks)

    assert await get_pipeline(ready.pipeline_id) == ready
    assert background_tasks.tasks == []


async def test_saving_lists_the_requirements_once_every_page_is_saved(
    fake_reader: FakePageReader, fake_model: FakeModelClient
) -> None:
    fake_reader.texts[IDENTITY_PAGE.url] = make_rule_page_text()
    fake_model.answers.extend(
        [make_found_requirements(), make_flags(), make_draft(make_drafted_rule())]
    )
    ready = await make_ready_pipeline(make_research())

    drafted = await confirm_and_save(ready)

    assert drafted.error_code is None
    assert drafted.research is not None
    assert drafted.research.areas[0].sources[0].status == "saved"
    assert drafted.research.areas[0].requirements == [make_requirement()]
    assert drafted.research.areas[0].notes == []


async def test_drafting_starts_by_itself_once_the_requirements_are_listed(
    fake_reader: FakePageReader, fake_model: FakeModelClient
) -> None:
    fake_reader.texts[IDENTITY_PAGE.url] = make_rule_page_text()
    fake_model.answers.extend(
        [make_found_requirements(), make_flags(), make_draft(make_drafted_rule())]
    )
    ready = await make_ready_pipeline(make_research())

    drafted = await confirm_and_save(ready)

    assert drafted.status == "draft"
    assert drafted.rule_set is not None
    assert drafted.rule_set.rules == [make_rule()]


async def test_drafting_that_stops_by_itself_keeps_the_requirements(
    fake_reader: FakePageReader, fake_model: FakeModelClient
) -> None:
    # Steps 4 and 5 are answered. Step 6 isn't: the fake raises IndexError, standing in for a bug.
    fake_reader.texts[IDENTITY_PAGE.url] = make_rule_page_text()
    fake_model.answers.extend([make_found_requirements(), make_flags()])
    ready = await make_ready_pipeline(make_research())

    with pytest.raises(IndexError):
        await confirm_and_save(ready)

    returned = await get_pipeline(ready.pipeline_id)
    assert returned.status == "requirements_ready"
    assert returned.error_code == ErrorCode.ENGINE_ERROR
    assert returned.research is not None
    assert returned.research.areas[0].requirements == [make_requirement()]


async def test_saving_notes_a_gap_when_an_areas_pages_list_no_requirement(
    fake_reader: FakePageReader, fake_model: FakeModelClient
) -> None:
    fake_reader.texts[IDENTITY_PAGE.url] = make_rule_page_text()
    fake_model.answers.append(FoundRequirements(requirements=[]))
    ready = await make_ready_pipeline(make_research())

    drafted = await confirm_and_save(ready)

    gap = ReviewNote(kind="gap", note=GAP_NOTE, detail=GAP_DETAIL, requirements=[])
    assert drafted.research is not None
    assert drafted.research.areas[0].notes == [gap]


async def test_listing_requirements_hands_the_saved_pages_back_when_the_model_fails(
    fake_reader: FakePageReader, fake_model: FakeModelClient
) -> None:
    fake_reader.texts[IDENTITY_PAGE.url] = make_rule_page_text()
    fake_model.error = AIError("deepseek: returned no answer in 2 attempts")
    ready = await make_ready_pipeline(make_research())

    returned = await confirm_and_save(ready)

    assert returned.status == "sources_ready"
    assert returned.error_code == ErrorCode.AI_UNAVAILABLE
    assert returned.research is not None
    assert returned.research.areas[0].sources[0].status == "saved"
    assert returned.research.areas[0].requirements == []


async def test_confirming_again_after_listing_failed_reads_no_page_and_lists_again(
    fake_reader: FakePageReader, fake_model: FakeModelClient
) -> None:
    fake_reader.texts[IDENTITY_PAGE.url] = make_rule_page_text()
    fake_model.error = AIError("deepseek: returned no answer in 2 attempts")
    ready = await make_ready_pipeline(make_research())
    await confirm_and_save(ready)

    # The model answers again.
    fake_model.error = None
    fake_model.answers.extend(
        [make_found_requirements(), make_flags(), make_draft(make_drafted_rule())]
    )
    drafted = await confirm_and_save(ready)

    assert fake_reader.reads == [[IDENTITY_PAGE.url]]
    assert drafted.status == "draft"


async def test_saving_hands_a_page_it_could_not_save_back_for_review() -> None:
    ready = await make_ready_pipeline(make_research())

    returned = await confirm_and_save(ready)

    assert returned.status == "sources_ready"
    assert returned.error_code is None
    assert returned.research is not None
    assert returned.research.areas[0].sources[0].status == "blocked"
    assert returned.research.areas[0].sources[0].problem == "unreachable"


async def test_confirming_again_reads_only_the_pages_not_saved_yet(
    fake_reader: FakePageReader, fake_model: FakeModelClient
) -> None:
    fake_reader.texts[IDENTITY_PAGE.url] = make_page_text()
    ready = await make_ready_pipeline()
    await builder.update_sources(ready.pipeline_id, REVIEW)
    await confirm_and_save(ready)

    # The admin's added page couldn't be opened the first time. It can now. Each of the two
    # pages then gets its requirements listed: none, here, so steps 5 and 6 ask the model nothing.
    fake_reader.texts[ADDED_URL] = make_page_text()
    fake_model.answers.extend([make_found_requirements(), make_found_requirements()])
    drafted = await confirm_and_save(ready)

    assert fake_reader.reads == [[IDENTITY_PAGE.url, ADDED_URL], [ADDED_URL]]
    assert drafted.status == "draft"


async def test_saving_hands_the_sources_back_with_search_unavailable_when_the_reader_fails(
    fake_reader: FakePageReader,
) -> None:
    fake_reader.error = SearchError("the page reader failed: tavily_extract returned an error")
    ready = await make_ready_pipeline(make_research())

    returned = await confirm_and_save(ready)

    assert returned.status == "sources_ready"
    assert returned.error_code == ErrorCode.SEARCH_UNAVAILABLE
    assert returned.research == ready.research


async def test_saving_hands_the_sources_back_with_engine_error_and_raises_when_a_bug_stops_it(
    fake_reader: FakePageReader,
) -> None:
    # RuntimeError stands in for any bug.
    fake_reader.error = RuntimeError("a bug")
    ready = await make_ready_pipeline(make_research())
    background_tasks = FakeTaskRunner()
    await builder.confirm_sources(ready.pipeline_id, background_tasks)

    with pytest.raises(RuntimeError):
        await background_tasks.run_tasks()

    returned = await get_pipeline(ready.pipeline_id)
    assert returned.status == "sources_ready"
    assert returned.error_code == ErrorCode.ENGINE_ERROR


async def test_start_research_raises_conflict_while_the_pages_are_saving(
    fake_model: FakeModelClient,
) -> None:
    ready = await make_ready_pipeline(make_research())
    await builder.confirm_sources(ready.pipeline_id, FakeTaskRunner())

    with pytest.raises(ConflictError):
        await builder.start_research(ready.pipeline_id, CHANGED_REQUEST, FakeTaskRunner())

    assert fake_model.questions == []


async def test_start_research_raises_conflict_while_the_requirements_are_being_listed(
    fake_model: FakeModelClient,
) -> None:
    ready = await make_ready_pipeline(make_research())
    await mark_extracting(ready.pipeline_id, make_research())

    with pytest.raises(ConflictError):
        await builder.start_research(ready.pipeline_id, CHANGED_REQUEST, FakeTaskRunner())

    assert fake_model.questions == []


async def test_start_drafting_marks_the_rules_drafting_and_drafts_them_in_the_background() -> None:
    extracted = await make_extracted_pipeline()
    background_tasks = FakeTaskRunner()

    drafting = await builder.start_drafting(extracted.pipeline_id, background_tasks)

    assert drafting.status == "drafting"
    assert len(background_tasks.tasks) == 1


async def test_drafting_saves_the_rules_and_marks_the_pipeline_a_draft(
    fake_model: FakeModelClient,
) -> None:
    fake_model.answers.append(make_draft(make_drafted_rule()))
    extracted = await make_extracted_pipeline()

    drafted = await start_and_draft(extracted)

    assert drafted.status == "draft"
    assert drafted.rule_set is not None
    assert drafted.rule_set.rules == [make_rule()]


async def test_drafting_hands_the_requirements_back_when_the_model_fails(
    fake_model: FakeModelClient,
) -> None:
    fake_model.error = AIError("anthropic/claude-sonnet-5-5: returned no answer in 2 attempts")
    extracted = await make_extracted_pipeline()

    returned = await start_and_draft(extracted)

    assert returned.status == "requirements_ready"
    assert returned.error_code == ErrorCode.AI_UNAVAILABLE
    assert returned.rule_set is None


async def test_drafting_hands_the_requirements_back_with_engine_error_and_raises_on_a_bug() -> None:
    # No answer is scripted: the fake raises IndexError, standing in for any bug.
    extracted = await make_extracted_pipeline()
    background_tasks = FakeTaskRunner()
    await builder.start_drafting(extracted.pipeline_id, background_tasks)

    with pytest.raises(IndexError):
        await background_tasks.run_tasks()

    returned = await get_pipeline(extracted.pipeline_id)
    assert returned.status == "requirements_ready"
    assert returned.error_code == ErrorCode.ENGINE_ERROR


async def test_start_drafting_raises_conflict_and_starts_nothing_before_the_requirements() -> None:
    ready = await make_ready_pipeline(make_research())
    background_tasks = FakeTaskRunner()

    with pytest.raises(ConflictError):
        await builder.start_drafting(ready.pipeline_id, background_tasks)

    assert await get_pipeline(ready.pipeline_id) == ready
    assert background_tasks.tasks == []


async def test_start_research_clears_the_drafted_rules(
    fake_model: FakeModelClient,
) -> None:
    fake_model.answers.append(make_draft(make_drafted_rule()))
    drafted = await start_and_draft(await make_extracted_pipeline())

    restarted = await builder.start_research(drafted.pipeline_id, REQUEST, FakeTaskRunner())

    assert restarted.status == "researching"
    assert restarted.rule_set is None


async def test_the_admin_edits_the_rules_then_approves_them_as_edited(
    fake_model: FakeModelClient,
) -> None:
    fake_model.answers.append(make_draft(make_drafted_rule(), make_drafted_rule("max_age")))
    drafted = await start_and_draft(await make_extracted_pipeline())
    edits = UpdateRulesRequest(
        rules=[EditedRule(rule_id="max_age_check", max_age_days=60)],
        documents=[],
    )

    edited = await builder.update_rules(drafted.pipeline_id, edits)
    approved = await builder.approve_pipeline(drafted.pipeline_id)

    assert [rule.max_age_days for rule in edited.rules] == [60]
    assert approved.status == "approved"
    assert approved.rule_set == edited


async def test_start_research_refuses_an_approved_pipeline_without_asking_the_model(
    fake_model: FakeModelClient,
) -> None:
    fake_model.answers.append(make_draft(make_drafted_rule()))
    drafted = await start_and_draft(await make_extracted_pipeline())
    approved = await builder.approve_pipeline(drafted.pipeline_id)
    questions_before = len(fake_model.questions)
    new_words = REQUEST.model_copy(update={"product": "savings account"})

    with pytest.raises(ConflictError):
        await builder.start_research(drafted.pipeline_id, new_words, FakeTaskRunner())

    assert await get_pipeline(drafted.pipeline_id) == approved
    assert len(fake_model.questions) == questions_before


async def confirm_and_save(pipeline: Pipeline) -> Pipeline:
    """Confirm the pipeline's sources, run the reading of its pages, and return where it stands."""
    background_tasks = FakeTaskRunner()
    await builder.confirm_sources(pipeline.pipeline_id, background_tasks)
    await background_tasks.run_tasks()
    return await get_pipeline(pipeline.pipeline_id)


async def make_ready_pipeline(research: Research | None = None) -> Pipeline:
    """A saved pipeline for REQUEST, its sources waiting for review: by default, one area empty."""
    pipeline = await create_pipeline(builder.new_pipeline_from(REQUEST))
    found = research or make_research_with_an_empty_area()
    await save_research(pipeline.pipeline_id, found)
    return await get_pipeline(pipeline.pipeline_id)


async def make_extracted_pipeline() -> Pipeline:
    """A saved pipeline for REQUEST listing make_requirement(), whose drafting stopped."""
    pipeline = await create_pipeline(builder.new_pipeline_from(REQUEST))
    research = make_research()
    area = research.areas[0].model_copy(update={"requirements": [make_requirement()]})
    await save_requirements(pipeline.pipeline_id, research.model_copy(update={"areas": [area]}))
    await return_drafting_failure(pipeline.pipeline_id, ErrorCode.AI_UNAVAILABLE)
    return await get_pipeline(pipeline.pipeline_id)


async def start_and_draft(pipeline: Pipeline) -> Pipeline:
    """Ask for the pipeline's rules, run their drafting, and return where it stands after."""
    background_tasks = FakeTaskRunner()
    await builder.start_drafting(pipeline.pipeline_id, background_tasks)
    await background_tasks.run_tasks()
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
