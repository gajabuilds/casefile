"""Saves and reads pipelines, and where their research stands."""

from collections.abc import Mapping
from datetime import UTC, datetime
from uuid import uuid4

from sqlalchemy import insert, select, update

from casefile.errors import ConflictError, ErrorCode, NotFoundError
from casefile.pipeline import NewPipeline, Pipeline, PipelineStatus, Research
from casefile.store.database import connection
from casefile.store.database.tables.pipelines import pipelines

RESEARCHING: PipelineStatus = "researching"
SOURCES_READY: PipelineStatus = "sources_ready"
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
    )
    row = {
        **new_pipeline.model_dump(),
        "research": None,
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
    """Save the pipeline's request, clear its old research, and mark it researching again.

    Raises ConflictError while its research still runs: one research at a time, even when the
    admin clicks twice.
    """
    is_research_finished = pipelines.c.status != RESEARCHING
    statement = (
        update(pipelines)
        .where(pipelines.c.id == pipeline_id, is_research_finished)
        .values(
            **new_pipeline.model_dump(),
            status=RESEARCHING,
            error_code=None,
            research=None,
        )
        .returning(*PIPELINE_COLUMNS)
    )

    async with connection.engine.begin() as database:
        result = await database.execute(statement)
        row = result.mappings().one_or_none()

    if row is None:
        message = f"pipeline {pipeline_id}: its research is still running"
        raise ConflictError(message)

    return Pipeline.model_validate(dict(row))


async def save_research(pipeline_id: str, research: Research) -> None:
    """Save what research found, and mark the pipeline's sources ready for the admin."""
    values = {"status": SOURCES_READY, "research": research.model_dump(mode="json")}
    await _update_pipeline(pipeline_id, values)


async def save_research_failure(pipeline_id: str, error_code: ErrorCode) -> None:
    """Mark the pipeline's research as failed, with the reason."""
    await _update_pipeline(pipeline_id, {"status": FAILED, "error_code": error_code})


async def fail_unfinished_research() -> None:
    """Mark research that a restart cut short as interrupted, so no admin waits on it forever."""
    statement = (
        update(pipelines)
        .where(pipelines.c.status == RESEARCHING)
        .values(status=FAILED, error_code=ErrorCode.INTERRUPTED)
    )

    async with connection.engine.begin() as database:
        await database.execute(statement)


async def _update_pipeline(pipeline_id: str, values: Mapping[str, object]) -> None:
    """Change some of a pipeline's columns."""
    statement = update(pipelines).where(pipelines.c.id == pipeline_id).values(values)

    async with connection.engine.begin() as database:
        await database.execute(statement)
