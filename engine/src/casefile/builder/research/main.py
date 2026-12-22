"""Step 2, Research: work out which KYC areas a request needs, and find official pages for each.

Code runs it in a fixed order; the model only reads and picks:
1. Plan (model): what the admin wants, the country's official sites, the KYC areas it needs, and
   searches for each area.
2. Search (code): runs each area's searches on the official sites through web_search, an MCP client
   of Tavily, and on the whole web for an area the sites found nothing for.
3. Pick (model): for each area, the official pages among the search results, each with a quote.

The model picks the areas and the sites; there is no fixed list, and the admin judges the areas
with the pages. Guardrails, in plain code: the coverage check sends back a plan with no area, an
area with no search, or no official site. A pick is kept only when its page came back from the
searches, its area is in the plan, and its quote is word for word in the page's text, so no page
or quote comes from the model's memory. Each gap goes back to the model, told what is missing, up
to the retry limit. An area still with no page after its retry is kept, empty: the admin sees
which area research couldn't cover, and the pages it did find aren't lost.
"""

import asyncio
import json
import re
from pathlib import Path

from casefile.ai import client
from casefile.ai.client import load_prompt
from casefile.ai.tools.web import web_search
from casefile.ai.tools.web.web_search import SearchResult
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
from casefile.tracing import log

PROMPTS = Path(__file__).parent / "prompts"
PLAN_PROMPT = load_prompt("research.plan", PROMPTS / "plan.md")
PICK_PROMPT = load_prompt("research.pick", PROMPTS / "pick.md")

# A domain on its own, such as sama.gov.sa: no scheme, no path. The search takes only these.
BARE_DOMAIN = re.compile(r"[a-z0-9-]+(\.[a-z0-9-]+)+")

# Anything that isn't a letter, a digit or a space: quote marks, dashes and markdown. A quote is
# compared word by word, because the search's text and the model write these differently.
NOT_A_WORD = re.compile(r"[^\w\s]")


async def research_sources(request: PipelineRequest) -> Research:
    """Return what the admin wants, the KYC areas it needs, and official pages for each area."""
    plan = await plan_searches(request)
    pages = await search_pages(plan)
    picks, picked_from = await pick_sources(plan, pages)
    return build_research(plan, picks, picked_from)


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
        prompt=PLAN_PROMPT,
        content=content,
        output_type=SearchPlan,
        effort="low",
    )


def find_plan_gaps(plan: SearchPlan) -> list[str]:
    """What the plan is missing: any area, a search for one of its areas, or its official sites."""
    if not plan.areas:
        return ["it has no areas"]

    gaps = [f"{entry.area} has no searches" for entry in plan.areas if not entry.queries]

    if not plan.official_sites:
        gaps.append("it names no official sites")

    for site in plan.official_sites:
        is_bare_domain = BARE_DOMAIN.fullmatch(site) is not None
        if not is_bare_domain:
            gaps.append(f"{site} is not a bare domain, such as sama.gov.sa")

    return gaps


async def search_pages(plan: SearchPlan) -> list[SearchResult]:
    """Run every area's searches at once; return every page found, once each."""
    searches = [search_area(entry, plan.official_sites) for entry in plan.areas]
    pages_per_area = await asyncio.gather(*searches)

    pages: list[SearchResult] = []
    for area_pages in pages_per_area:
        pages.extend(area_pages)

    if not pages:
        message = "the web search found no pages for any area"
        raise SearchError(message)

    return drop_repeated_pages(pages)


async def search_area(entry: PlannedArea, sites: list[str]) -> list[SearchResult]:
    """Run one area's searches, up to the limit, on the official sites first.

    The open web is mostly blogs and vendors, so the sites come first. When they have nothing on
    the area, or the model named one wrong, the same searches run on the whole web, and the pick
    step keeps only official pages from those.
    """
    queries = entry.queries[: settings.searches_per_area]
    pages = await web_search.search_client.search(queries, sites=sites)

    if pages:
        return pages

    return await search_whole_web(entry)


async def search_whole_web(entry: PlannedArea) -> list[SearchResult]:
    """Run one area's searches, up to the limit, on the whole web."""
    queries = entry.queries[: settings.searches_per_area]
    return await web_search.search_client.search(queries, sites=[])


def drop_repeated_pages(pages: list[SearchResult]) -> list[SearchResult]:
    """Keep the first copy of each page: two searches often find the same official page."""
    unique: dict[str, SearchResult] = {}

    for page in pages:
        unique.setdefault(page.url, page)

    return list(unique.values())


async def pick_sources(
    plan: SearchPlan, pages: list[SearchResult]
) -> tuple[list[SourcePick], list[SearchResult]]:
    """Ask the model to pick official pages for each area, again for an area left without one.

    Returns the picks, and the pages they were picked from: a retry adds pages from the whole web.
    """
    attempts = 1 + settings.research_retries
    gaps: list[str] = []
    picks: list[SourcePick] = []
    empty_areas: list[PlannedArea] = []

    for attempt in range(1, attempts + 1):
        answer = await ask_for_picks(plan, pages, gaps)
        picks = keep_found_picks(answer.picks, plan, pages)
        empty_areas = find_empty_areas(plan, picks)

        is_complete = empty_areas == []
        is_last_attempt = attempt == attempts
        if is_complete or is_last_attempt:
            break

        # The official sites had nothing that fits these areas: look on the whole web before
        # asking again. The pick step still keeps only official pages from what it finds.
        gaps = [f"{entry.area} has no page" for entry in empty_areas]
        pages = await add_web_pages(empty_areas, pages)

    # An area still without a page stays in the research, empty, for the admin to see. Area
    # names are the model's labels, such as sanctions_screening, never customer data.
    if empty_areas:
        log.warning("research.areas_without_page", areas=[entry.area for entry in empty_areas])

    return picks, pages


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
        prompt=PICK_PROMPT,
        content=content,
        output_type=SourcePicks,
        effort="low",
    )


def keep_found_picks(
    picks: list[SourcePick], plan: SearchPlan, pages: list[SearchResult]
) -> list[SourcePick]:
    """Keep a pick only when its page was found, its area is planned and its quote is on it."""
    contents = {page.url: page.content for page in pages}
    planned_areas = {entry.area for entry in plan.areas}
    kept: list[SourcePick] = []

    for pick in picks:
        is_found = pick.url in contents
        is_planned = pick.area in planned_areas
        is_on_page = is_quoted(pick.quote, contents.get(pick.url, ""))
        is_kept = is_found and is_planned and is_on_page

        if is_kept:
            kept.append(pick)

    return kept


def is_quoted(quote: str, content: str) -> bool:
    """Whether the quote has enough words to prove something, and those words are in the content.

    Case, spacing and punctuation don't count, so a model that writes a curly quote mark as a
    straight one, or drops a page's markdown, still quotes the page.
    """
    quote_words = words_of(quote)
    has_enough_words = len(quote_words) >= settings.quote_min_words

    # Spaces around both, so the quote matches whole words only: "ank must" is not in "bank must".
    padded_quote = f" {' '.join(quote_words)} "
    padded_content = f" {' '.join(words_of(content))} "
    is_in_content = padded_quote in padded_content

    return has_enough_words and is_in_content


def words_of(text: str) -> list[str]:
    """The text's words, in lower case, without punctuation."""
    plain = NOT_A_WORD.sub(" ", text)
    return plain.lower().split()


def find_empty_areas(plan: SearchPlan, picks: list[SourcePick]) -> list[PlannedArea]:
    """The plan's areas that no kept pick covers."""
    picked_areas = {pick.area for pick in picks}
    return [entry for entry in plan.areas if entry.area not in picked_areas]


async def add_web_pages(areas: list[PlannedArea], pages: list[SearchResult]) -> list[SearchResult]:
    """Search the whole web for these areas; return the pages found before, with these added."""
    pages_per_area = await asyncio.gather(*(search_whole_web(entry) for entry in areas))
    all_pages = list(pages)

    for area_pages in pages_per_area:
        all_pages.extend(area_pages)

    return drop_repeated_pages(all_pages)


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
            source = Source(
                url=pick.url,
                title=titles[pick.url],
                reason=pick.reason,
                quote=pick.quote,
            )
            sources.append(source)

    return ResearchArea(area=entry.area, reason=entry.reason, sources=sources)
