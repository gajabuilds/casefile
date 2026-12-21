"""Small builders for test data. Each returns a valid object; a test changes only what it checks."""

from casefile.ai.tools.web_search import SearchResult
from casefile.builder.research.schema import (
    Intent,
    PlannedArea,
    SearchPlan,
    SourcePick,
    SourcePicks,
)

INTENT = Intent(
    country="SA",
    customer="individual",
    product="investment account",
    documents=[],
    summary="Onboard Saudi investors.",
)

IDENTITY_PAGE = SearchResult(
    url="https://rulebook.sama.gov.sa/en/identity",
    title="Customer identification | SAMA Rulebook",
    content="Banks must verify the national ID of every customer.",
)

ADDRESS_PAGE = SearchResult(
    url="https://rulebook.sama.gov.sa/en/address",
    title="National address | SAMA Rulebook",
    content="Banks must record the customer's national address.",
)


def make_search_plan(*, empty_areas: tuple[str, ...] = ()) -> SearchPlan:
    """A plan with an identity area and an address area, each with one search.

    Each of empty_areas is added after them with no search, as an incomplete plan has.
    """
    areas = [make_planned_area("identity", queries=["SAMA KYC customer identification"])]
    areas.append(make_planned_area("address", queries=["SAMA KYC national address"]))

    for area in empty_areas:
        areas.append(make_planned_area(area, queries=[]))

    return SearchPlan(intent=INTENT, areas=areas)


def make_planned_area(area: str, *, queries: list[str]) -> PlannedArea:
    """One planned area, with a reason and the given searches."""
    return PlannedArea(area=area, reason=f"Saudi rules require {area} checks.", queries=queries)


def make_found_pages() -> list[SearchResult]:
    """The pages the searches find for make_search_plan(): one per area."""
    return [IDENTITY_PAGE, ADDRESS_PAGE]


def make_picks() -> SourcePicks:
    """The model's picks for make_search_plan(): the found page for each area."""
    identity = make_pick("identity", url=IDENTITY_PAGE.url)
    address = make_pick("address", url=ADDRESS_PAGE.url)
    return SourcePicks(picks=[identity, address])


def make_pick(area: str, *, url: str) -> SourcePick:
    """One pick, with a reason."""
    return SourcePick(area=area, url=url, reason=f"SAMA's official rules on {area}.")
