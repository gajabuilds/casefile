"""The builder's entry points: every action the API can ask the builder for.

Each one runs its steps in the order of the Flow 1 diagram. Step 1 is quick, so the admin hears at
once whether the request is accepted, and a rejected request is never saved. Research takes a
minute or two, so it runs after the request is saved, in the background, and saves where it stands
on the pipeline. Step 3 is the admin's review of what research found: plain rules apply their
edits, and nothing is drafted from the sources until they confirm them.
"""

from collections.abc import Awaitable, Callable
from typing import Protocol

from casefile.api.routes.builder.setup_pipeline.models import PipelineRequest
from casefile.api.routes.builder.update_sources.models import UpdateSourcesRequest
from casefile.builder.receive.main import receive_request
from casefile.builder.research.main import research_sources
from casefile.builder.review.main import apply_review, ensure_ready_to_confirm
from casefile.errors import AIError, ConflictError, ErrorCode, SearchError
from casefile.pipeline import NewPipeline, Pipeline, Research
from casefile.store.repository.pipeline import (
    create_pipeline,
    get_pipeline,
    mark_sources_confirmed,
    restart_research,
    save_research,
    save_research_failure,
    save_reviewed_research,
)


class TaskRunner(Protocol):
    """Runs work after the caller has its answer. FastAPI's BackgroundTasks is one."""

    def add_task[**Params](
        self,
        func: Callable[Params, Awaitable[None]],
        *args: Params.args,
        **kwargs: Params.kwargs,
    ) -> None:
        """Run func(*args, **kwargs) once the caller has its answer."""
        ...


async def setup_pipeline(request: PipelineRequest, background_tasks: TaskRunner) -> Pipeline:
    """Check the admin's request, save it as a new pipeline, and start its research."""
    # 1. Receive request: reject it unless it is a KYC request. A rejected request isn't saved.
    await receive_request(request)

    # Accepted: save it, researching, so the admin can follow its research.
    pipeline = await create_pipeline(new_pipeline_from(request))

    # 2. Research, in the background: it takes a minute or two, and the admin polls the pipeline.
    background_tasks.add_task(research_pipeline, pipeline, request)
    return pipeline


async def start_research(
    pipeline_id: str, request: PipelineRequest, background_tasks: TaskRunner
) -> Pipeline:
    """Research a saved pipeline again: from step 1 when the admin changed its words, else step 2.

    The engine compares the words itself, so no caller can skip step 1 with new words.
    """
    pipeline = await get_pipeline(pipeline_id)
    ensure_research_finished(pipeline)

    # 1. Receive request, for new words only: step 1 accepted the saved words already. Rejected
    # words raise here, and the pipeline keeps its words and research.
    is_request_changed = new_pipeline_from(request) != new_pipeline_from(pipeline)
    if is_request_changed:
        await receive_request(request)

    # Accepted: save the words and clear the old research, which answered them.
    restarted = await restart_research(pipeline_id, new_pipeline_from(request))

    # 2. Research, in the background, as for a new pipeline.
    background_tasks.add_task(research_pipeline, restarted, request)
    return restarted


async def research_pipeline(pipeline: Pipeline, request: PipelineRequest) -> None:
    """Research a saved pipeline, then save what research found, or why it failed."""
    # What the admin wants, the KYC areas it needs, and official pages for each.
    try:
        research = await research_sources(request)
    except AIError:
        await save_research_failure(pipeline.pipeline_id, ErrorCode.AI_UNAVAILABLE)
        return
    except SearchError:
        await save_research_failure(pipeline.pipeline_id, ErrorCode.SEARCH_UNAVAILABLE)
        return
    except Exception:
        # No caller waits on background work, so this is where its bugs are handled, as the 500
        # handler does for a request: save that research failed, so the admin isn't left
        # waiting, then raise again so the server logs it.
        await save_research_failure(pipeline.pipeline_id, ErrorCode.ENGINE_ERROR)
        raise

    await save_research(pipeline.pipeline_id, research)


async def update_sources(pipeline_id: str, review: UpdateSourcesRequest) -> Research:
    """Step 3, Review sources: apply the admin's edits to what research found, and save them."""
    pipeline = await get_pipeline(pipeline_id)
    research = research_waiting_for_review(pipeline)

    reviewed = apply_review(research, review)
    await save_reviewed_research(pipeline_id, reviewed)
    return reviewed


async def confirm_sources(pipeline_id: str) -> Pipeline:
    """Step 3, Review sources: confirm the admin's sources, once every area has a page."""
    pipeline = await get_pipeline(pipeline_id)
    research = research_waiting_for_review(pipeline)

    ensure_ready_to_confirm(research)
    return await mark_sources_confirmed(pipeline_id)


def new_pipeline_from(request: PipelineRequest | Pipeline) -> NewPipeline:
    """The words step 1 checks and research works from. Research doesn't read the admin's pages."""
    return NewPipeline(
        country=request.country,
        customer=request.customer,
        product=request.product,
        instruction=request.instruction,
    )


def ensure_research_finished(pipeline: Pipeline) -> None:
    """Raise ConflictError while the pipeline's research still runs: one research at a time."""
    is_researching = pipeline.status == "researching"
    if is_researching:
        message = f"pipeline {pipeline.pipeline_id}: its research is still running"
        raise ConflictError(message)


def research_waiting_for_review(pipeline: Pipeline) -> Research:
    """The pipeline's research, or ConflictError unless its sources wait for the admin's review."""
    is_waiting_for_review = pipeline.status == "sources_ready"

    if is_waiting_for_review and pipeline.research is not None:
        return pipeline.research

    message = f"pipeline {pipeline.pipeline_id}: its sources aren't waiting for review"
    raise ConflictError(message)
