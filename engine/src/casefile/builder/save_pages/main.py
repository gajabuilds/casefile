"""Step 3, Save pages: read each confirmed page and save a copy, so quotes can be checked later.

Code and a tool, no AI. Two guardrails decide which pages are saved. Readable page: enough words
to be a regulation, not an error or empty page. Size cap: short enough for the steps that read a
page in full. A page that fails either, or that the reader couldn't open, is blocked with why.
"""

import asyncio
from collections.abc import Awaitable
from hashlib import sha256

from casefile.ai.tools.web import page_reader
from casefile.config import settings
from casefile.pipeline import PageProblem, Research, ResearchArea, Source, SourceStatus
from casefile.store import file_store
from casefile.tracing import log


async def save_pages(pipeline_id: str, research: Research) -> Research:
    """Read every page not saved yet, and save a copy of each one the guardrails pass.

    Returns the research with each page read marked saved, or blocked with its problem. Raises
    SearchError when the reader itself fails, and then nothing is saved.
    """
    links = links_to_read(research)
    is_every_page_saved = len(links) == 0
    if is_every_page_saved:
        return research

    texts = await page_reader.reader_client.read(links)
    problems = await save_readable_pages(pipeline_id, links, texts)

    blocked_links = [link for link in links if problems[link] is not None]
    log.info("builder.save_pages_done", pages=len(links), blocked=len(blocked_links))
    return with_page_results(research, problems)


def links_to_read(research: Research) -> list[str]:
    """Each page's link once, even when two areas share it, leaving out pages saved already."""
    links: list[str] = []

    for area in research.areas:
        for source in area.sources:
            is_saved = source.status == "saved"
            is_listed = source.url in links
            if is_saved or is_listed:
                continue
            links.append(source.url)

    return links


async def save_readable_pages(
    pipeline_id: str, links: list[str], texts: dict[str, str]
) -> dict[str, PageProblem | None]:
    """Save a copy of each page the guardrails pass. Returns each link's problem: None if saved."""
    problems: dict[str, PageProblem | None] = {
        link: find_problem(texts.get(link)) for link in links
    }

    saves: list[Awaitable[None]] = []
    for link in links:
        is_readable = problems[link] is None
        if is_readable:
            path = page_copy_path(pipeline_id, link)
            saves.append(file_store.files.save_text(path, texts[link]))

    await asyncio.gather(*saves)
    return problems


def find_problem(text: str | None) -> PageProblem | None:
    """Why a page's text can't be used, or None when it can. None as text: it couldn't be opened."""
    if text is None:
        return "unreachable"

    word_count = len(text.split())

    # Readable page.
    if word_count < settings.page_min_words:
        return "too_short"

    # Size cap.
    if word_count > settings.page_max_words:
        return "too_long"

    return None


def page_copy_path(pipeline_id: str, url: str) -> str:
    """Where a page's copy is saved: in the pipeline's folder, named by its link's hash.

    The hash makes a safe file name from any link, and the same link always gets the same file.
    """
    link_hash = sha256(url.encode()).hexdigest()
    return f"pages/{pipeline_id}/{link_hash}.txt"


def with_page_results(research: Research, problems: dict[str, PageProblem | None]) -> Research:
    """The research with each page just read marked saved, or blocked with its problem."""
    areas = [with_area_results(area, problems) for area in research.areas]
    return research.model_copy(update={"areas": areas})


def with_area_results(area: ResearchArea, problems: dict[str, PageProblem | None]) -> ResearchArea:
    """The area with each of its pages just read marked saved, or blocked."""
    sources = [with_page_result(source, problems) for source in area.sources]
    return area.model_copy(update={"sources": sources})


def with_page_result(source: Source, problems: dict[str, PageProblem | None]) -> Source:
    """The page marked with what reading it found, or unchanged when it wasn't read this time."""
    is_unread = source.url not in problems
    if is_unread:
        return source

    problem = problems[source.url]
    status: SourceStatus = "saved" if problem is None else "blocked"
    return source.model_copy(update={"status": status, "problem": problem})
