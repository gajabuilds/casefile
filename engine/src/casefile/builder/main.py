"""The builder's entry points: every action the API can ask the builder for.

Each one runs its steps in the order of the Flow 1 diagram. Step 1 is quick, so the admin hears at
once whether the request is accepted, and a rejected request is never saved. Research takes a
minute or two, so it runs after the request is saved, in the background, and saves where it stands
on the pipeline.
"""

from collections.abc import Awaitable, Callable
from typing import Protocol

from casefile.api.routes.builder.setup_pipeline.models import PipelineRequest
from casefile.builder.receive.main import receive_request
from casefile.builder.research.main import research_sources
from casefile.errors import AIError, ErrorCode, SearchError
from casefile.pipeline import NewPipeline, Pipeline
from casefile.store.repository.pipeline import (
    create_pipeline,
    save_research,
    save_research_failure,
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
    new_pipeline = NewPipeline(
        country=request.country,
        customer=request.customer,
        product=request.product,
        instruction=request.instruction,
    )
    pipeline = await create_pipeline(new_pipeline)

    # 2. Research, in the background: it takes a minute or two, and the admin polls the pipeline.
    background_tasks.add_task(research_pipeline, pipeline, request)
    return pipeline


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
