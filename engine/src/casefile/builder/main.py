"""The builder's entry points: every action the API can ask the builder for.

Each one runs its steps in the order of the Flow 1 diagram. Step 1 is quick, so the admin hears at
once whether the request is accepted, and a rejected request is never saved. Research takes a
minute or two, so it runs after the request is saved, in the background, and saves where it stands
on the pipeline. The admin then reviews what research found: plain rules apply their edits. Once
they confirm, step 3 saves a copy of each page, in the background too. A page it can't save goes
back to the admin, who removes it or swaps in another link, and confirms again. Once every page is
saved, the rest runs by itself, still in the background: step 4 lists what each area's pages
require, step 5 checks those requirements as a whole, leaving notes for the admin, and step 6
drafts the rules from them and saves them on the pipeline. If drafting stops, the requirements are
kept, and the admin asks for the rules again. Last, the admin edits the rules, by plain rules too,
and approves the pipeline, which locks it.
"""

from collections.abc import Awaitable, Callable
from typing import Protocol

from casefile.api.routes.builder.setup_pipeline.models import PipelineRequest
from casefile.api.routes.builder.update_rules.models import UpdateRulesRequest
from casefile.api.routes.builder.update_sources.models import UpdateSourcesRequest
from casefile.builder.approve.main import apply_rule_edits, ensure_ready_to_approve
from casefile.builder.draft_rules.main import draft_rules
from casefile.builder.extract_requirements.main import extract_requirements
from casefile.builder.receive.main import receive_request
from casefile.builder.reflect.main import reflect
from casefile.builder.research.main import research_sources
from casefile.builder.review.main import apply_review, ensure_ready_to_confirm
from casefile.builder.save_pages.main import save_pages
from casefile.builder.status_checks import (
    ensure_can_research_again,
    requirements_waiting_for_rules,
    research_waiting_for_review,
    rules_waiting_for_approval,
)
from casefile.errors import AIError, ErrorCode, SearchError
from casefile.pipeline import NewPipeline, Pipeline, Research, RuleSet
from casefile.store.repository.pipeline import (
    create_pipeline,
    get_pipeline,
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
    ensure_can_research_again(pipeline)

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
    """The admin's review: apply their edits to what research found, and save them."""
    pipeline = await get_pipeline(pipeline_id)
    research = research_waiting_for_review(pipeline)

    reviewed = apply_review(research, review)
    await save_reviewed_research(pipeline_id, reviewed)
    return reviewed


async def confirm_sources(pipeline_id: str, background_tasks: TaskRunner) -> Pipeline:
    """The admin's review: confirm their sources, once every area has a page, then save them."""
    pipeline = await get_pipeline(pipeline_id)
    research = research_waiting_for_review(pipeline)

    ensure_ready_to_confirm(research)
    saving = await mark_saving_pages(pipeline_id)

    # 3. Save pages, then steps 4 to 6, in the background: reading every page takes a few seconds,
    # listing a long page's requirements a minute or more, and drafting the rules under a minute.
    background_tasks.add_task(save_pipeline_pages, pipeline_id, research)
    return saving


async def save_pipeline_pages(pipeline_id: str, research: Research) -> None:
    """Save a copy of each page, then list its requirements, or hand the pages back to the admin."""
    try:
        saved = await save_pages(pipeline_id, research)
    except SearchError:
        await return_pages_failure(pipeline_id, ErrorCode.SEARCH_UNAVAILABLE)
        return
    except Exception:
        # As in research_pipeline: hand the sources back, so the admin isn't left waiting, then
        # raise again so the server logs the bug.
        await return_pages_failure(pipeline_id, ErrorCode.ENGINE_ERROR)
        raise

    if is_every_page_saved(saved):
        await mark_extracting(pipeline_id, saved)
        await extract_pipeline_requirements(pipeline_id, saved)
        return

    # A page couldn't be saved: the admin removes it or swaps in another link, then confirms again.
    await return_blocked_pages(pipeline_id, saved)


async def extract_pipeline_requirements(pipeline_id: str, research: Research) -> None:
    """List what each area's saved pages require, check it and draft the rules, or hand back.

    When listing or checking fails, the pages stay saved, so confirming again reads none of them.
    """
    try:
        # 4. Extract requirements: one model call per saved page, all at once.
        extracted = await extract_requirements(pipeline_id, research)
        # 5. Reflect: one model call over every requirement, for notes the admin settles.
        reflected = await reflect(extracted)
    except AIError:
        await return_pages_failure(pipeline_id, ErrorCode.AI_UNAVAILABLE)
        return
    except Exception:
        # As in research_pipeline: hand the sources back, then raise again so the bug is logged.
        await return_pages_failure(pipeline_id, ErrorCode.ENGINE_ERROR)
        raise

    await save_requirements(pipeline_id, reflected)
    await draft_pipeline_rules(pipeline_id, reflected)


async def start_drafting(pipeline_id: str, background_tasks: TaskRunner) -> Pipeline:
    """Drafting stopped, and the admin asks again: draft the rules, in the background."""
    pipeline = await get_pipeline(pipeline_id)
    research = requirements_waiting_for_rules(pipeline)
    drafting = await mark_drafting(pipeline_id)

    background_tasks.add_task(draft_pipeline_rules, pipeline_id, research)
    return drafting


async def draft_pipeline_rules(pipeline_id: str, research: Research) -> None:
    """Draft the rules and save them on the pipeline, or hand its requirements back."""
    try:
        # 6. Draft config: one model call over every requirement, and one more when a rule
        # doesn't fit its check.
        drafted = await draft_rules(research)
    except AIError:
        await return_drafting_failure(pipeline_id, ErrorCode.AI_UNAVAILABLE)
        return
    except Exception:
        # As in research_pipeline: hand the requirements back, then raise again to log the bug.
        await return_drafting_failure(pipeline_id, ErrorCode.ENGINE_ERROR)
        raise

    await save_draft(pipeline_id, drafted)


async def update_rules(pipeline_id: str, edits: UpdateRulesRequest) -> RuleSet:
    """Before approving: apply the admin's edits to the drafted rules, and save them."""
    pipeline = await get_pipeline(pipeline_id)
    rule_set = rules_waiting_for_approval(pipeline)

    edited = apply_rule_edits(rule_set, edits)
    await save_edited_rules(pipeline_id, edited)
    return edited


async def approve_pipeline(pipeline_id: str) -> Pipeline:
    """The admin approves the rules as they stand, once there is one: the pipeline is locked."""
    pipeline = await get_pipeline(pipeline_id)
    rule_set = rules_waiting_for_approval(pipeline)

    ensure_ready_to_approve(rule_set)
    return await mark_approved(pipeline_id)


def new_pipeline_from(request: PipelineRequest | Pipeline) -> NewPipeline:
    """The words step 1 checks and research works from. Research doesn't read the admin's pages."""
    return NewPipeline(
        country=request.country,
        customer=request.customer,
        product=request.product,
        instruction=request.instruction,
    )


def is_every_page_saved(research: Research) -> bool:
    """Whether every page of every area has its copy saved."""
    for area in research.areas:
        for source in area.sources:
            is_unsaved = source.status != "saved"
            if is_unsaved:
                return False

    return True
