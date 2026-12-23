"""Saves and reads pipelines, where their research stands, and the rules drafted for them."""

from collections.abc import Mapping
from datetime import UTC, datetime
from uuid import uuid4

from sqlalchemy import ColumnElement, insert, select, update

from casefile.errors import ConflictError, ErrorCode, NotFoundError
from casefile.pipeline import (
    RUNNING_STATUSES,
    NewPipeline,
    Pipeline,
    PipelineStatus,
    Research,
    RuleSet,
)
from casefile.store.database import connection
from casefile.store.database.tables.pipelines import pipelines

RESEARCHING: PipelineStatus = "researching"
SOURCES_READY: PipelineStatus = "sources_ready"
SAVING_PAGES: PipelineStatus = "saving_pages"
EXTRACTING: PipelineStatus = "extracting"
REQUIREMENTS_READY: PipelineStatus = "requirements_ready"
DRAFTING: PipelineStatus = "drafting"
DRAFT: PipelineStatus = "draft"
APPROVED: PipelineStatus = "approved"
FAILED: PipelineStatus = "failed"

# Every column a Pipeline is read from, under the names its fields have.
PIPELINE_COLUMNS = (
    pipelines.c.id.label("pipeline_id"),
    pipelines.c.country,
    pipelines.c.customer,
    pipelines.c.product,
    pipelines.c.instruction,
    pipelines.c.created_at,
    pipelines.c.status,
    pipelines.c.error_code,
    pipelines.c.research,
    pipelines.c.rule_set,
    pipelines.c.approved_at,
)


async def create_pipeline(new_pipeline: NewPipeline) -> Pipeline:
    """Save an accepted request as a new pipeline, researching."""
    pipeline = Pipeline(
        **new_pipeline.model_dump(),
        pipeline_id=f"pip_{uuid4().hex}",
        created_at=datetime.now(UTC),
        status=RESEARCHING,
        error_code=None,
        research=None,
        rule_set=None,
        approved_at=None,
    )
    row = {
        **new_pipeline.model_dump(),
        "research": None,
        "rule_set": None,
        "id": pipeline.pipeline_id,
        "status": pipeline.status,
        "created_at": pipeline.created_at,
    }

    async with connection.engine.begin() as database:
        await database.execute(insert(pipelines).values(row))

    return pipeline


async def get_pipeline(pipeline_id: str) -> Pipeline:
    """Return the pipeline with this id, with what its research found, or raise NotFoundError."""
    query = select(*PIPELINE_COLUMNS).where(pipelines.c.id == pipeline_id)

    async with connection.engine.connect() as database:
        result = await database.execute(query)
        row = result.mappings().one_or_none()

    if row is None:
        message = f"pipeline {pipeline_id}: not found"
        raise NotFoundError(message)

    return Pipeline.model_validate(dict(row))


async def get_pipelines() -> list[Pipeline]:
    """Return every pipeline, newest first. A demo has a handful, so there are no pages."""
    query = select(*PIPELINE_COLUMNS).order_by(pipelines.c.created_at.desc())

    async with connection.engine.connect() as database:
        result = await database.execute(query)
        rows = result.mappings().all()

    return [Pipeline.model_validate(dict(row)) for row in rows]


async def restart_research(pipeline_id: str, new_pipeline: NewPipeline) -> Pipeline:
    """Save the pipeline's request, clear its old research and rules, and mark it researching again.

    Raises ConflictError while its research, or the saving or reading of its pages, still runs:
    one piece of work at a time, even when the admin clicks twice. An approved pipeline is locked.
    """
    is_idle_and_unlocked = pipelines.c.status.not_in([*RUNNING_STATUSES, APPROVED])
    values = {
        **new_pipeline.model_dump(),
        "status": RESEARCHING,
        "error_code": None,
        "research": None,
        "rule_set": None,
    }
    message = f"pipeline {pipeline_id}: its work still runs, or it is approved"
    return await _update_pipeline_if(pipeline_id, is_idle_and_unlocked, values, message)


async def save_reviewed_research(pipeline_id: str, research: Research) -> Pipeline:
    """Save the admin's edits to research, while its sources still wait for review.

    Raises ConflictError once they don't, such as after the admin confirmed them in another tab.
    """
    is_waiting_for_review = pipelines.c.status == SOURCES_READY
    values = {"research": research.model_dump(mode="json")}
    message = f"pipeline {pipeline_id}: its sources aren't waiting for review"
    return await _update_pipeline_if(pipeline_id, is_waiting_for_review, values, message)


async def mark_saving_pages(pipeline_id: str) -> Pipeline:
    """Confirm the pipeline's sources and mark its pages saving, while they wait for review.

    Clears why an earlier saving didn't finish: this one starts afresh.
    """
    is_waiting_for_review = pipelines.c.status == SOURCES_READY
    values = {"status": SAVING_PAGES, "error_code": None}
    message = f"pipeline {pipeline_id}: its sources aren't waiting for review"
    return await _update_pipeline_if(pipeline_id, is_waiting_for_review, values, message)


async def mark_extracting(pipeline_id: str, research: Research) -> None:
    """Save the research with every page's copy saved, and mark its requirements being listed."""
    values = {"status": EXTRACTING, "research": research.model_dump(mode="json")}
    await _update_pipeline(pipeline_id, values)


async def save_requirements(pipeline_id: str, research: Research) -> None:
    """Save the research with each area's requirements and notes, and mark its rules drafting.

    Both at once: a status in between with no work running would end the web app's polling.
    """
    values = {"status": DRAFTING, "research": research.model_dump(mode="json")}
    await _update_pipeline(pipeline_id, values)


async def mark_drafting(pipeline_id: str) -> Pipeline:
    """Mark the pipeline's rules drafting again, while its requirements wait for them.

    Clears why an earlier drafting didn't finish: this one starts afresh. Raises ConflictError
    once the requirements don't wait, such as after the admin asked for the rules in another tab.
    """
    is_waiting_for_rules = pipelines.c.status == REQUIREMENTS_READY
    values = {"status": DRAFTING, "error_code": None}
    message = f"pipeline {pipeline_id}: its requirements aren't waiting for rules"
    return await _update_pipeline_if(pipeline_id, is_waiting_for_rules, values, message)


async def save_draft(pipeline_id: str, rule_set: RuleSet) -> None:
    """Save the pipeline's drafted rules, and mark the pipeline a draft."""
    values = {"status": DRAFT, "rule_set": rule_set.model_dump(mode="json")}
    await _update_pipeline(pipeline_id, values)


async def save_edited_rules(pipeline_id: str, rule_set: RuleSet) -> Pipeline:
    """Save the admin's edits to the drafted rules, while they still wait for approval.

    Raises ConflictError once they don't, such as after the admin approved them in another tab.
    """
    is_waiting_for_approval = pipelines.c.status == DRAFT
    values = {"rule_set": rule_set.model_dump(mode="json")}
    message = f"pipeline {pipeline_id}: its rules aren't waiting for approval"
    return await _update_pipeline_if(pipeline_id, is_waiting_for_approval, values, message)


async def mark_approved(pipeline_id: str) -> Pipeline:
    """Approve the pipeline's rules, while they wait for it: from then on nothing changes it."""
    is_waiting_for_approval = pipelines.c.status == DRAFT
    values = {"status": APPROVED, "approved_at": datetime.now(UTC)}
    message = f"pipeline {pipeline_id}: its rules aren't waiting for approval"
    return await _update_pipeline_if(pipeline_id, is_waiting_for_approval, values, message)


async def return_drafting_failure(pipeline_id: str, error_code: ErrorCode) -> None:
    """Hand the requirements back, with why drafting their rules didn't finish."""
    await _update_pipeline(pipeline_id, {"status": REQUIREMENTS_READY, "error_code": error_code})


async def return_blocked_pages(pipeline_id: str, research: Research) -> None:
    """Save the research with its blocked pages, and hand the sources back for review."""
    values = {"status": SOURCES_READY, "research": research.model_dump(mode="json")}
    await _update_pipeline(pipeline_id, values)


async def return_pages_failure(pipeline_id: str, error_code: ErrorCode) -> None:
    """Hand the sources back for the admin's review, with why their pages' reading didn't finish.

    Pages already saved keep their copies, so confirming again only does what is left.
    """
    await _update_pipeline(pipeline_id, {"status": SOURCES_READY, "error_code": error_code})


async def save_research(pipeline_id: str, research: Research) -> None:
    """Save what research found, and mark the pipeline's sources ready for the admin."""
    values = {"status": SOURCES_READY, "research": research.model_dump(mode="json")}
    await _update_pipeline(pipeline_id, values)


async def save_research_failure(pipeline_id: str, error_code: ErrorCode) -> None:
    """Mark the pipeline's research as failed, with the reason."""
    await _update_pipeline(pipeline_id, {"status": FAILED, "error_code": error_code})


async def stop_unfinished_work() -> None:
    """Mark work a restart cut short as interrupted, so no admin waits on it forever.

    Research fails. Saving pages or listing their requirements hands the sources back for review,
    with the admin's edits kept, so the admin confirms them again. Drafting hands the requirements
    back, so the admin asks for the rules again.
    """
    stop_research = (
        update(pipelines)
        .where(pipelines.c.status == RESEARCHING)
        .values(status=FAILED, error_code=ErrorCode.INTERRUPTED)
    )
    stop_saving = (
        update(pipelines)
        .where(pipelines.c.status.in_([SAVING_PAGES, EXTRACTING]))
        .values(status=SOURCES_READY, error_code=ErrorCode.INTERRUPTED)
    )
    stop_drafting = (
        update(pipelines)
        .where(pipelines.c.status == DRAFTING)
        .values(status=REQUIREMENTS_READY, error_code=ErrorCode.INTERRUPTED)
    )

    async with connection.engine.begin() as database:
        await database.execute(stop_research)
        await database.execute(stop_saving)
        await database.execute(stop_drafting)


async def _update_pipeline_if(
    pipeline_id: str,
    condition: ColumnElement[bool],
    values: Mapping[str, object],
    conflict_message: str,
) -> Pipeline:
    """Change some of a pipeline's columns only while condition holds, and return the pipeline.

    Raises ConflictError when it doesn't. Checking and changing in one statement means two clicks
    at once can't both pass the check.
    """
    statement = (
        update(pipelines)
        .where(pipelines.c.id == pipeline_id, condition)
        .values(values)
        .returning(*PIPELINE_COLUMNS)
    )

    async with connection.engine.begin() as database:
        result = await database.execute(statement)
        row = result.mappings().one_or_none()

    if row is None:
        raise ConflictError(conflict_message)

    return Pipeline.model_validate(dict(row))


async def _update_pipeline(pipeline_id: str, values: Mapping[str, object]) -> None:
    """Change some of a pipeline's columns, unless it is approved: an approved one is locked."""
    is_unlocked = pipelines.c.status != APPROVED
    statement = update(pipelines).where(pipelines.c.id == pipeline_id, is_unlocked).values(values)

    async with connection.engine.begin() as database:
        await database.execute(statement)
