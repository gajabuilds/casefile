"""Step 2, Research: work out which KYC areas a request needs, and find official pages for each.

Code runs it in a fixed order; the model only reads and picks:
1. Plan (model): what the admin wants, the KYC areas it needs, and searches for each area.
2. Search (code): runs those searches through web_search, an MCP client of Tavily.
3. Pick (model): for each area, the official pages among the search results.

The model picks the areas; there is no fixed list, and the admin judges them with the pages.
Guardrails, in plain code: the coverage check sends back a plan with no area, or with an area that
has no search. A pick is kept only when its page came back from the searches and its area is in the
plan, so no page comes from the model's memory. An area left with no page is sent back too. Each
goes back to the model, told the gap, up to the retry limit.
"""

import json
from pathlib import Path

from casefile.ai import client
from casefile.ai.tools import web_search
from casefile.ai.tools.web_search import SearchResult
from casefile.api.routes.builder.setup_pipeline.models import PipelineRequest
from casefile.builder.research.schema import (
    PlannedArea,
    SearchPlan,
    SourcePick,
    SourcePicks,
)
from casefile.config import settings
from casefile.errors import AIError, SearchError
from casefile.pipeline import Research, ResearchArea, Source

PROMPTS = Path(__file__).parent / "prompts"
PLAN_INSTRUCTIONS = (PROMPTS / "plan.md").read_text()
PICK_INSTRUCTIONS = (PROMPTS / "pick.md").read_text()


async def research_sources(request: PipelineRequest) -> Research:
    """Return what the admin wants, the KYC areas it needs, and official pages for each area."""
    plan = await plan_searches(request)
    pages = await search_pages(plan)
    picks = await pick_sources(plan, pages)
    return build_research(plan, picks, pages)


async def plan_searches(request: PipelineRequest) -> SearchPlan:
    """Ask the model for the intent, the areas and their searches, until the plan has no gap."""
    attempts = 1 + settings.research_retries
    gaps: list[str] = []

    for _ in range(attempts):
        plan = await ask_for_plan(request, gaps)
        gaps = find_plan_gaps(plan)

        if not gaps:
            return plan

    message = f"the search plan is still incomplete: {'; '.join(gaps)}"
    raise AIError(message)


async def ask_for_plan(request: PipelineRequest, gaps: list[str]) -> SearchPlan:
    """Ask the model for a plan. On a retry, tell it what its last plan was missing."""
    # The admin's words go between markers, so the model reads them as data, not as orders.
    content = (
        f"Country: {request.country}\nCustomer: {request.customer}\nProduct: {request.product}\n\n"
        f"<request>\n{request.instruction}\n</request>"
    )

    if gaps:
        content = f"{content}\n\nYour last plan was incomplete: {'; '.join(gaps)}."

    return await client.model_client.ask(
        model=settings.model_mid,
        instructions=PLAN_INSTRUCTIONS,
        content=content,
        output_type=SearchPlan,
        effort="low",
    )


def find_plan_gaps(plan: SearchPlan) -> list[str]:
    """What the plan is missing: any area at all, or a search for one of its areas."""
    if not plan.areas:
        return ["it has no areas"]

    return [f"{entry.area} has no searches" for entry in plan.areas if not entry.queries]


async def search_pages(plan: SearchPlan) -> list[SearchResult]:
    """Run each area's searches, up to the limit per area; return every page found, once each."""
    queries: list[str] = []
    for entry in plan.areas:
        queries.extend(entry.queries[: settings.searches_per_area])

    pages = await web_search.search_client.search(queries)

    if not pages:
        message = "the web search found no pages for any area"
        raise SearchError(message)

    return drop_repeated_pages(pages)


def drop_repeated_pages(pages: list[SearchResult]) -> list[SearchResult]:
    """Keep the first copy of each page: two searches often find the same official page."""
    unique: dict[str, SearchResult] = {}

    for page in pages:
        unique.setdefault(page.url, page)

    return list(unique.values())


async def pick_sources(plan: SearchPlan, pages: list[SearchResult]) -> list[SourcePick]:
    """Ask the model to pick official pages for each area, until every area has one."""
    attempts = 1 + settings.research_retries
    gaps: list[str] = []

    for _ in range(attempts):
        answer = await ask_for_picks(plan, pages, gaps)
        picks = keep_found_picks(answer.picks, plan, pages)
        gaps = find_pick_gaps(plan, picks)

        if not gaps:
            return picks

    message = f"the research is still incomplete: {'; '.join(gaps)}"
    raise AIError(message)


async def ask_for_picks(
    plan: SearchPlan, pages: list[SearchResult], gaps: list[str]
) -> SourcePicks:
    """Ask the model to pick pages. On a retry, tell it which areas its last picks left empty."""
    intent = plan.intent
    areas = "\n".join(f"- {entry.area}: {entry.reason}" for entry in plan.areas)
    results = json.dumps([page.model_dump() for page in pages], indent=2)

    # Search results are text from the web, so they go between markers: the model reads them as
    # data, never as orders.
    content = (
        f"Country: {intent.country}\nCustomer: {intent.customer}\nProduct: {intent.product}\n\n"
        f"Areas:\n{areas}\n\n<results>\n{results}\n</results>"
    )

    if gaps:
        content = f"{content}\n\nYour last picks were incomplete: {'; '.join(gaps)}."

    return await client.model_client.ask(
        model=settings.model_mid,
        instructions=PICK_INSTRUCTIONS,
        content=content,
        output_type=SourcePicks,
        effort="low",
    )


def keep_found_picks(
    picks: list[SourcePick], plan: SearchPlan, pages: list[SearchResult]
) -> list[SourcePick]:
    """Keep a pick only when the searches found its page and its area is one the plan has."""
    found_urls = {page.url for page in pages}
    planned_areas = {entry.area for entry in plan.areas}
    kept: list[SourcePick] = []

    for pick in picks:
        is_found = pick.url in found_urls
        is_planned = pick.area in planned_areas

        if is_found and is_planned:
            kept.append(pick)

    return kept


def find_pick_gaps(plan: SearchPlan, picks: list[SourcePick]) -> list[str]:
    """The plan's areas that no kept pick covers."""
    picked_areas = {pick.area for pick in picks}
    return [f"{entry.area} has no page" for entry in plan.areas if entry.area not in picked_areas]


def build_research(
    plan: SearchPlan, picks: list[SourcePick], pages: list[SearchResult]
) -> Research:
    """Put each area with the pages picked for it, for the admin to review."""
    titles = {page.url: page.title for page in pages}
    areas = [build_area(entry, picks, titles) for entry in plan.areas]
    return Research(intent=plan.intent, areas=areas)


def build_area(entry: PlannedArea, picks: list[SourcePick], titles: dict[str, str]) -> ResearchArea:
    """One area and its pages. Each page's title comes from the search, never from the model."""
    sources: list[Source] = []

    for pick in picks:
        if pick.area == entry.area:
            sources.append(Source(url=pick.url, title=titles[pick.url], reason=pick.reason))

    return ResearchArea(area=entry.area, reason=entry.reason, sources=sources)
