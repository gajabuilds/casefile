"""Step 3, Review sources: apply the admin's edits to what research found, by plain rules.

The admin keeps or removes areas and pages, adds pages by their link, and rewrites the
description. No AI runs in this step: code applies the rules, and the admin decides.
Rules: an area must be one research found, since adding an area comes later. A page research
found keeps its own title, reason and quote, whatever the browser sends, so the evidence can't be
edited. A page the admin adds must be an https link, and is saved as theirs, with no quote:
nothing has read it yet. Confirming needs every area to have at least one page.
"""

from urllib.parse import urlparse

from casefile.api.routes.builder.update_sources.models import (
    ReviewedArea,
    UpdateSourcesRequest,
)
from casefile.errors import InputError
from casefile.pipeline import Research, ResearchArea, Source


def apply_review(research: Research, review: UpdateSourcesRequest) -> Research:
    """Research as the admin reviewed it: their description, and the areas and pages they kept."""
    area_names = [reviewed.area for reviewed in review.areas]
    ensure_listed_once(area_names, "the review")

    found_areas = {area.area: area for area in research.areas}
    areas = [review_area(reviewed, found_areas) for reviewed in review.areas]
    intent = research.intent.model_copy(update={"summary": review.summary})

    return Research(intent=intent, areas=areas)


def ensure_ready_to_confirm(research: Research) -> None:
    """Raise InputError while an area has no page: every check must cite one."""
    empty_areas = [area.area for area in research.areas if area.sources == []]

    if empty_areas:
        names = ", ".join(empty_areas)
        message = f"{names} has no page: add a page to it, or remove it, before you confirm"
        raise InputError(message)


def ensure_listed_once(names: list[str], where: str) -> None:
    """Raise InputError when a name is listed twice: the admin's list would be ambiguous."""
    repeated = sorted({name for name in names if names.count(name) > 1})

    if repeated:
        message = f"{', '.join(repeated)} is listed twice in {where}"
        raise InputError(message)


def review_area(reviewed: ReviewedArea, found_areas: dict[str, ResearchArea]) -> ResearchArea:
    """One area as the admin kept it, with research's reason for it and the pages they kept."""
    found_area = found_areas.get(reviewed.area)

    if found_area is None:
        message = f"research found no area called {reviewed.area}: adding an area comes later"
        raise InputError(message)

    ensure_listed_once(reviewed.source_urls, reviewed.area)
    found_pages = {source.url: source for source in found_area.sources}
    sources = [keep_or_add_page(url, found_pages) for url in reviewed.source_urls]

    return ResearchArea(area=found_area.area, reason=found_area.reason, sources=sources)


def keep_or_add_page(url: str, found_pages: dict[str, Source]) -> Source:
    """The saved page with this link, unchanged, or a new page the admin added by its link."""
    found_page = found_pages.get(url)

    if found_page is not None:
        return found_page

    ensure_web_link(url)
    return Source(url=url, title=url, reason=None, quote=None, origin="admin")


def ensure_web_link(url: str) -> None:
    """Raise InputError unless the link is an https address of a site, with no spaces."""
    parts = urlparse(url)
    is_https = parts.scheme == "https"
    has_site = parts.hostname is not None
    is_one_word = " " not in url

    if is_https and has_site and is_one_word:
        return

    message = f"{url} isn't a web link: add a page by its https:// address"
    raise InputError(message)
