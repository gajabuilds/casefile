"""A stand-in for the web search: returns canned pages and records every search. Costs nothing."""

from dataclasses import dataclass, field

from casefile.ai.tools.web_search import SearchResult
from casefile.errors import SearchError


@dataclass(frozen=True)
class Search:
    """One search the code asked for, and the sites it was kept to: none means the whole web."""

    query: str
    sites: list[str]


@dataclass
class FakeWebSearchClient:
    """Answers searches on official sites with pages, and searches of the whole web with web_pages.

    A search in unfound_on_sites finds nothing on the official sites, as a site with no page on
    that area would.
    """

    pages: list[SearchResult]
    web_pages: list[SearchResult] = field(default_factory=list[SearchResult])
    unfound_on_sites: list[str] = field(default_factory=list[str])
    error: SearchError | None = None
    searches: list[Search] = field(default_factory=list[Search])

    async def search(self, queries: list[str], *, sites: list[str]) -> list[SearchResult]:
        """Record the searches and return the canned pages, or raise the canned error."""
        for query in queries:
            self.searches.append(Search(query=query, sites=sites))

        if self.error is not None:
            raise self.error

        if not sites:
            return list(self.web_pages)

        is_found_on_sites = any(query not in self.unfound_on_sites for query in queries)
        if is_found_on_sites:
            return list(self.pages)

        return []
