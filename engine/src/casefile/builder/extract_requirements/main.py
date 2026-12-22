"""Step 4, Extract requirements: list what each area's saved pages require, each with its quote.

One model call per saved page, all at once. A page confirmed for two areas is read once, for
both. The model gets the page's whole saved text and the areas it was confirmed for, and lists
each requirement in plain words, with the page's own words as its quote.

Guardrails, in plain code:
- Quote holds its list: a quote that stops at a colon, just before the list it opens, proves
  nothing, as in "persons who are" before the list of who. The model is asked again, told which
  quotes, up to extract_retries times. A quote still cut is kept, and step 5, Reflect, notes it.
- Quote exists on the saved page: a requirement is kept only when its area is one the page was
  confirmed for and its quote is word for word on the saved copy, so no requirement comes from
  the model's memory. The others are dropped and counted. One page gives one area at most
  requirements_per_area.
"""

import asyncio
from pathlib import Path

from pydantic import BaseModel

from casefile.ai import client
from casefile.ai.client import load_prompt
from casefile.builder.extract_requirements.schema import FoundRequirement, FoundRequirements
from casefile.config import settings
from casefile.pipeline import Intent, Requirement, Research, ResearchArea
from casefile.quote import is_quoted, stops_before_list
from casefile.store import file_store
from casefile.store.file_store import page_copy_path
from casefile.tracing import log

PROMPT = load_prompt("extract_requirements", Path(__file__).parent / "prompt.md")


class SavedPage(BaseModel):
    """A saved page to read: its link, its saved text, and the areas the admin confirmed it for."""

    url: str
    text: str
    areas: list[ResearchArea]


class AreaRequirement(BaseModel):
    """A requirement code kept, and the area it is for."""

    area: str
    requirement: Requirement


class PageReading(BaseModel):
    """What one page gave: the requirements kept, and how many the guardrail dropped."""

    kept: list[AreaRequirement]
    dropped: int


async def extract_requirements(pipeline_id: str, research: Research) -> Research:
    """Return the research with each area's requirements, read from its saved pages.

    Raises AIError when the model fails on any page, and then no requirement is kept.
    """
    pages = await read_saved_pages(pipeline_id, research)
    # Every page at once: each is one model call, and a long page takes a minute or more.
    readings = await asyncio.gather(*(read_requirements(research.intent, page) for page in pages))

    kept: list[AreaRequirement] = []
    for reading in readings:
        kept.extend(reading.kept)

    dropped = sum(reading.dropped for reading in readings)
    log.info("builder.extract_done", pages=len(pages), requirements=len(kept), dropped=dropped)
    return with_requirements(research, kept)


async def read_saved_pages(pipeline_id: str, research: Research) -> list[SavedPage]:
    """Each page the admin confirmed, once, with its saved text and every area it is for."""
    areas_by_url = areas_by_page(research)
    reads = [file_store.files.read_text(page_copy_path(pipeline_id, url)) for url in areas_by_url]
    texts = await asyncio.gather(*reads)

    pages: list[SavedPage] = []
    for (url, areas), text in zip(areas_by_url.items(), texts, strict=True):
        pages.append(SavedPage(url=url, text=text, areas=areas))

    return pages


def areas_by_page(research: Research) -> dict[str, list[ResearchArea]]:
    """Each page's link, in the order first met, with every area it was confirmed for."""
    areas_by_url: dict[str, list[ResearchArea]] = {}

    for area in research.areas:
        for source in area.sources:
            areas_by_url.setdefault(source.url, []).append(area)

    return areas_by_url


async def read_requirements(intent: Intent, page: SavedPage) -> PageReading:
    """Ask the model for one saved page's requirements, and keep those quoted on the page."""
    answer = await ask_until_lists_quoted(intent, page)
    quoted = keep_quoted(page, answer.requirements)
    kept = keep_first_per_area(page.url, quoted)

    dropped = len(answer.requirements) - len(quoted)
    return PageReading(kept=kept, dropped=dropped)


async def ask_until_lists_quoted(intent: Intent, page: SavedPage) -> FoundRequirements:
    """Ask for the page's requirements, and again while a quote stops before its list.

    Asks at most 1 + extract_retries times, and returns the last answer, cut quotes and all.
    """
    answer = await ask_for_requirements(intent, page, cut_quotes=[])

    for _ in range(settings.extract_retries):
        cut_quotes = find_cut_quotes(page, answer.requirements)
        is_whole = len(cut_quotes) == 0
        if is_whole:
            return answer

        log.warning("builder.quote_cut_before_list", url=page.url, quotes=len(cut_quotes))
        answer = await ask_for_requirements(intent, page, cut_quotes=cut_quotes)

    return answer


def find_cut_quotes(page: SavedPage, found: list[FoundRequirement]) -> list[str]:
    """The quotes that stop at a colon on the page, before the list they open."""
    cut_quotes: list[str] = []

    for requirement in found:
        if stops_before_list(requirement.quote, page.text):
            cut_quotes.append(requirement.quote)

    return cut_quotes


async def ask_for_requirements(
    intent: Intent, page: SavedPage, *, cut_quotes: list[str]
) -> FoundRequirements:
    """Ask the model what the page requires for each area it was confirmed for.

    On a retry, tell it which of its last quotes stopped at a colon, before their list.
    """
    area_lines = "\n".join(f"- {area.area}: {area.reason}" for area in page.areas)
    limit = settings.requirements_per_area

    # The page's text goes between markers, so the model reads it as data, not as orders.
    content = (
        f"Country: {intent.country}\nCustomer: {intent.customer}\nProduct: {intent.product}\n"
        f"What the admin wants: {intent.summary}\n\n"
        f"The areas this page was confirmed for, at most {limit} requirements each:\n"
        f"{area_lines}\n\n"
        f'<page url="{page.url}">\n{page.text}\n</page>'
    )

    if cut_quotes:
        listed = "; ".join(f'"{quote}"' for quote in cut_quotes)
        content = (
            f"{content}\n\nIn your last answer, these quotes stop at a colon, before the list "
            f"they open: {listed}. Quote each together with its list."
        )

    return await client.model_client.ask(
        model=settings.model_mid,
        prompt=PROMPT,
        content=content,
        output_type=FoundRequirements,
        effort="low",
    )


def keep_quoted(page: SavedPage, found: list[FoundRequirement]) -> list[FoundRequirement]:
    """Keep a requirement only when it is for one of the page's areas and its quote is on it."""
    area_names = {area.area for area in page.areas}
    kept: list[FoundRequirement] = []

    for requirement in found:
        is_for_page_area = requirement.area in area_names
        is_on_page = is_quoted(requirement.quote, page.text)

        if is_for_page_area and is_on_page:
            kept.append(requirement)

    return kept


def keep_first_per_area(url: str, found: list[FoundRequirement]) -> list[AreaRequirement]:
    """The first requirements_per_area of each area: the model lists the most important first."""
    counts: dict[str, int] = {}
    kept: list[AreaRequirement] = []

    for found_requirement in found:
        count = counts.get(found_requirement.area, 0)
        has_room = count < settings.requirements_per_area
        if has_room:
            kept.append(area_requirement(url, found_requirement))
            counts[found_requirement.area] = count + 1

    return kept


def area_requirement(url: str, found: FoundRequirement) -> AreaRequirement:
    """A kept requirement, with the link of the page it is quoted from."""
    requirement = Requirement(description=found.description, quote=found.quote, url=url)
    return AreaRequirement(area=found.area, requirement=requirement)


def with_requirements(research: Research, kept: list[AreaRequirement]) -> Research:
    """The research with each area's requirements, replacing any from an earlier reading."""
    areas: list[ResearchArea] = []

    for area in research.areas:
        requirements = [entry.requirement for entry in kept if entry.area == area.area]
        areas.append(area.model_copy(update={"requirements": requirements}))

    return research.model_copy(update={"areas": areas})
