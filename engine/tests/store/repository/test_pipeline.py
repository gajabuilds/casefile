"""Tests for the pipeline repository: saving pipelines, where their research stands, their rules."""

import pytest
from sqlalchemy import update

from casefile.errors import ConflictError, ErrorCode, NotFoundError
from casefile.pipeline import (
    NewPipeline,
    PageProblem,
    Pipeline,
    Requirement,
    Research,
    ReviewNote,
    SourceStatus,
)
from casefile.store.database import connection
from casefile.store.database.tables.pipelines import pipelines
from casefile.store.repository.pipeline import (
    create_pipeline,
    get_pipeline,
    get_pipelines,
    mark_approved,
    mark_drafting,
    mark_extracting,
    mark_saving_pages,
    restart_research,
    return_blocked_pages,
    return_drafting_failure,
    return_pages_failure,
    save_draft,
    save_edited_rules,
    save_requirements,
    save_research,
    save_research_failure,
    save_reviewed_research,
    stop_unfinished_work,
)
from tests.factories import make_research, make_research_with_an_empty_area, make_rule_set

pytestmark = pytest.mark.usefixtures("test_database")

# Leaves out the quote of every page in every area, when a research record is dumped.
EVERY_QUOTE = {"areas": {"__all__": {"sources": {"__all__": {"quote"}}}}}

# Leaves out whether each page is saved, and why not, when a research record is dumped.
EVERY_PAGE_STATUS = {"areas": {"__all__": {"sources": {"__all__": {"status", "problem"}}}}}

# Leaves out the research's notes, and each area's requirements and notes, when it is dumped.
EVERY_REQUIREMENTS_AND_NOTES = {"notes": True, "areas": {"__all__": {"requirements", "notes"}}}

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


async def test_stop_unfinished_work_marks_research_still_running_failed_and_interrupted() -> None:
    created = await create_pipeline(NEW_PIPELINE)

    await stop_unfinished_work()

    fetched = await get_pipeline(created.pipeline_id)
    assert fetched.status == "failed"
    assert fetched.error_code == ErrorCode.INTERRUPTED


async def test_stop_unfinished_work_hands_pages_still_saving_back_for_review() -> None:
    created = await create_pipeline(NEW_PIPELINE)
    await save_research(created.pipeline_id, make_research())
    await mark_saving_pages(created.pipeline_id)

    await stop_unfinished_work()

    fetched = await get_pipeline(created.pipeline_id)
    assert fetched.status == "sources_ready"
    assert fetched.error_code == ErrorCode.INTERRUPTED
    assert fetched.research == make_research()


async def test_stop_unfinished_work_hands_pages_still_being_read_back_for_review() -> None:
    created = await create_pipeline(NEW_PIPELINE)
    saved_research = make_research_with_every_page("saved")
    await mark_extracting(created.pipeline_id, saved_research)

    await stop_unfinished_work()

    fetched = await get_pipeline(created.pipeline_id)
    assert fetched.status == "sources_ready"
    assert fetched.error_code == ErrorCode.INTERRUPTED
    assert fetched.research == saved_research


async def test_stop_unfinished_work_leaves_finished_work_alone() -> None:
    created = await create_pipeline(NEW_PIPELINE)
    await save_research(created.pipeline_id, make_research())

    await stop_unfinished_work()

    fetched = await get_pipeline(created.pipeline_id)
    assert fetched.status == "sources_ready"
    assert fetched.error_code is None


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


async def test_mark_saving_pages_marks_sources_waiting_for_review_saving() -> None:
    pipeline = await create_pipeline(NEW_PIPELINE)
    await save_research(pipeline.pipeline_id, make_research())

    saving = await mark_saving_pages(pipeline.pipeline_id)

    assert saving.status == "saving_pages"
    assert saving.research == make_research()


async def test_mark_saving_pages_clears_why_an_earlier_saving_did_not_finish() -> None:
    pipeline = await create_pipeline(NEW_PIPELINE)
    await save_research(pipeline.pipeline_id, make_research())
    await return_pages_failure(pipeline.pipeline_id, ErrorCode.SEARCH_UNAVAILABLE)

    saving = await mark_saving_pages(pipeline.pipeline_id)

    assert saving.error_code is None


async def test_mark_saving_pages_raises_conflict_once_the_pages_are_saving() -> None:
    pipeline = await create_pipeline(NEW_PIPELINE)
    await save_research(pipeline.pipeline_id, make_research())
    await mark_saving_pages(pipeline.pipeline_id)

    with pytest.raises(ConflictError):
        await mark_saving_pages(pipeline.pipeline_id)


async def test_mark_extracting_saves_the_saved_pages_and_marks_requirements_being_listed() -> None:
    pipeline = await create_pipeline(NEW_PIPELINE)
    await save_research(pipeline.pipeline_id, make_research())
    saved_research = make_research_with_every_page("saved")

    await mark_extracting(pipeline.pipeline_id, saved_research)

    fetched = await get_pipeline(pipeline.pipeline_id)
    assert fetched.status == "extracting"
    assert fetched.research == saved_research


async def test_restart_research_raises_conflict_while_requirements_are_being_listed() -> None:
    pipeline = await create_pipeline(NEW_PIPELINE)
    await mark_extracting(pipeline.pipeline_id, make_research_with_every_page("saved"))

    with pytest.raises(ConflictError):
        await restart_research(pipeline.pipeline_id, NEW_PIPELINE)


async def test_save_requirements_saves_them_with_their_notes_and_marks_the_rules_drafting() -> None:
    pipeline = await create_pipeline(NEW_PIPELINE)
    await mark_extracting(pipeline.pipeline_id, make_research_with_every_page("saved"))
    research = make_research_with_a_noted_requirement()

    await save_requirements(pipeline.pipeline_id, research)

    fetched = await get_pipeline(pipeline.pipeline_id)
    assert fetched.status == "drafting"
    assert fetched.research == research


async def test_return_pages_failure_hands_the_sources_back_with_why() -> None:
    pipeline = await create_pipeline(NEW_PIPELINE)
    saved_research = make_research_with_every_page("saved")
    await mark_extracting(pipeline.pipeline_id, saved_research)

    await return_pages_failure(pipeline.pipeline_id, ErrorCode.AI_UNAVAILABLE)

    fetched = await get_pipeline(pipeline.pipeline_id)
    assert fetched.status == "sources_ready"
    assert fetched.error_code == ErrorCode.AI_UNAVAILABLE
    assert fetched.research == saved_research


async def test_return_blocked_pages_saves_the_research_and_hands_it_back_for_review() -> None:
    pipeline = await create_pipeline(NEW_PIPELINE)
    await save_research(pipeline.pipeline_id, make_research())
    blocked_research = make_research_with_every_page("blocked")

    await return_blocked_pages(pipeline.pipeline_id, blocked_research)

    fetched = await get_pipeline(pipeline.pipeline_id)
    assert fetched.status == "sources_ready"
    assert fetched.research == blocked_research


async def test_get_pipeline_reads_research_saved_before_pages_had_a_status() -> None:
    created = await create_pipeline(NEW_PIPELINE)
    saved_without_status = make_research().model_dump(mode="json", exclude=EVERY_PAGE_STATUS)

    # Written straight to the table, as research was saved before step 3 marked its pages.
    statement = (
        update(pipelines)
        .where(pipelines.c.id == created.pipeline_id)
        .values(status="sources_ready", research=saved_without_status)
    )
    async with connection.engine.begin() as database:
        await database.execute(statement)

    fetched = await get_pipeline(created.pipeline_id)

    assert fetched.research is not None
    assert fetched.research.areas[0].sources[0].status == "pending"
    assert fetched.research.areas[0].sources[0].problem is None


async def test_get_pipeline_reads_research_saved_before_areas_had_requirements() -> None:
    created = await create_pipeline(NEW_PIPELINE)
    saved_without_requirements = make_research().model_dump(
        mode="json", exclude=EVERY_REQUIREMENTS_AND_NOTES
    )

    # Written straight to the table, as research was saved before steps 4 and 5 were built.
    statement = (
        update(pipelines)
        .where(pipelines.c.id == created.pipeline_id)
        .values(status="sources_ready", research=saved_without_requirements)
    )
    async with connection.engine.begin() as database:
        await database.execute(statement)

    fetched = await get_pipeline(created.pipeline_id)

    assert fetched.research is not None
    assert fetched.research.areas[0].requirements == []
    assert fetched.research.areas[0].notes == []
    assert fetched.research.notes == []


async def test_mark_drafting_marks_requirements_waiting_for_rules_drafting_and_clears_why() -> None:
    pipeline = await make_pipeline_waiting_for_rules()

    drafting = await mark_drafting(pipeline.pipeline_id)

    assert drafting.status == "drafting"
    assert drafting.error_code is None
    assert await get_pipeline(pipeline.pipeline_id) == drafting


async def test_mark_drafting_raises_conflict_unless_the_requirements_wait_for_rules() -> None:
    pipeline = await create_pipeline(NEW_PIPELINE)
    await save_research(pipeline.pipeline_id, make_research())

    with pytest.raises(ConflictError):
        await mark_drafting(pipeline.pipeline_id)


async def test_save_draft_saves_the_rules_and_marks_the_pipeline_a_draft() -> None:
    pipeline = await make_pipeline_waiting_for_rules()
    await mark_drafting(pipeline.pipeline_id)

    await save_draft(pipeline.pipeline_id, make_rule_set())

    fetched = await get_pipeline(pipeline.pipeline_id)
    assert fetched.status == "draft"
    assert fetched.rule_set == make_rule_set()


async def test_get_pipelines_returns_a_drafts_rules_with_it() -> None:
    pipeline = await make_pipeline_waiting_for_rules()
    await save_draft(pipeline.pipeline_id, make_rule_set())

    listed = await get_pipelines()

    assert listed == [await get_pipeline(pipeline.pipeline_id)]
    assert listed[0].rule_set == make_rule_set()


async def test_restart_research_clears_the_drafted_rules() -> None:
    pipeline = await make_pipeline_waiting_for_rules()
    await save_draft(pipeline.pipeline_id, make_rule_set())

    restarted = await restart_research(pipeline.pipeline_id, NEW_PIPELINE)

    assert restarted.rule_set is None
    assert (await get_pipeline(pipeline.pipeline_id)).rule_set is None


async def test_save_edited_rules_saves_them_and_the_pipeline_stays_a_draft() -> None:
    drafted = await make_drafted_pipeline()
    passport = make_rule_set().documents[0].model_copy(update={"only_for": "Foreign residents"})
    edited = make_rule_set().model_copy(update={"documents": [passport]})

    saved = await save_edited_rules(drafted.pipeline_id, edited)

    assert saved.status == "draft"
    assert saved.rule_set == edited
    assert await get_pipeline(drafted.pipeline_id) == saved


async def test_mark_approved_marks_a_draft_approved_with_its_date() -> None:
    drafted = await make_drafted_pipeline()

    approved = await mark_approved(drafted.pipeline_id)

    assert approved.status == "approved"
    assert approved.approved_at is not None
    assert approved.rule_set == drafted.rule_set
    assert await get_pipeline(drafted.pipeline_id) == approved


async def test_mark_approved_raises_conflict_before_the_rules_are_drafted() -> None:
    pipeline = await make_pipeline_waiting_for_rules()

    with pytest.raises(ConflictError):
        await mark_approved(pipeline.pipeline_id)

    assert await get_pipeline(pipeline.pipeline_id) == pipeline


async def test_nothing_changes_an_approved_pipeline() -> None:
    drafted = await make_drafted_pipeline()
    approved = await mark_approved(drafted.pipeline_id)

    with pytest.raises(ConflictError):
        await mark_approved(drafted.pipeline_id)
    with pytest.raises(ConflictError):
        await save_edited_rules(drafted.pipeline_id, make_rule_set())
    with pytest.raises(ConflictError):
        await restart_research(drafted.pipeline_id, NEW_PIPELINE)
    await save_draft(drafted.pipeline_id, make_rule_set())
    await save_research_failure(drafted.pipeline_id, ErrorCode.ENGINE_ERROR)

    assert await get_pipeline(drafted.pipeline_id) == approved


async def test_return_drafting_failure_hands_the_requirements_back_with_why() -> None:
    pipeline = await make_pipeline_waiting_for_rules()
    await mark_drafting(pipeline.pipeline_id)

    await return_drafting_failure(pipeline.pipeline_id, ErrorCode.AI_UNAVAILABLE)

    fetched = await get_pipeline(pipeline.pipeline_id)
    assert fetched.status == "requirements_ready"
    assert fetched.error_code == ErrorCode.AI_UNAVAILABLE
    assert fetched.research == pipeline.research


async def test_stop_unfinished_work_hands_rules_still_drafting_back_as_interrupted() -> None:
    pipeline = await make_pipeline_waiting_for_rules()
    await mark_drafting(pipeline.pipeline_id)

    await stop_unfinished_work()

    fetched = await get_pipeline(pipeline.pipeline_id)
    assert fetched.status == "requirements_ready"
    assert fetched.error_code == ErrorCode.INTERRUPTED


async def make_pipeline_waiting_for_rules() -> Pipeline:
    """A saved pipeline whose area lists a requirement, handed back: its drafting stopped."""
    pipeline = await create_pipeline(NEW_PIPELINE)
    await save_requirements(pipeline.pipeline_id, make_research_with_a_requirement())
    await return_drafting_failure(pipeline.pipeline_id, ErrorCode.AI_UNAVAILABLE)
    return await get_pipeline(pipeline.pipeline_id)


async def make_drafted_pipeline() -> Pipeline:
    """A saved pipeline whose drafted rules, make_rule_set(), wait for the admin's approval."""
    pipeline = await make_pipeline_waiting_for_rules()
    await save_draft(pipeline.pipeline_id, make_rule_set())
    return await get_pipeline(pipeline.pipeline_id)


def make_research_with_a_requirement() -> Research:
    """make_research_with_every_page("saved"), with one requirement for its area."""
    research = make_research_with_every_page("saved")
    requirement = Requirement(
        description="Verify the customer's identity with a valid national ID.",
        quote="Banks shall verify the identity of every customer",
        url=research.areas[0].sources[0].url,
    )
    area = research.areas[0].model_copy(update={"requirements": [requirement]})
    return research.model_copy(update={"areas": [area]})


def make_research_with_every_page(status: SourceStatus) -> Research:
    """make_research(), with every page marked saved, or blocked as unreachable."""
    research = make_research()
    problem: PageProblem | None = "unreachable" if status == "blocked" else None
    page = research.areas[0].sources[0].model_copy(update={"status": status, "problem": problem})
    area = research.areas[0].model_copy(update={"sources": [page]})
    return research.model_copy(update={"areas": [area]})


def make_research_with_a_noted_requirement() -> Research:
    """make_research_with_a_requirement(), with step 5's notes: on its requirement, and overall."""
    research = make_research_with_a_requirement()
    area = research.areas[0]
    note = ReviewNote(
        kind="not_a_customer_check",
        note="This is about the bank's records, not the customer.",
        requirements=area.requirements,
    )
    missing = ReviewNote(
        kind="missing",
        note="The admin asked for sanctions screening, and no area covers it.",
        requirements=[],
    )
    noted_area = area.model_copy(update={"notes": [note]})
    return research.model_copy(update={"areas": [noted_area], "notes": [missing]})
