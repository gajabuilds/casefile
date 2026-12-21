"""A stand-in for the web search: returns canned pages and records every search. Costs nothing."""

from dataclasses import dataclass, field

from casefile.ai.tools.web_search import SearchResult
from casefile.errors import SearchError


@dataclass
class FakeWebSearchClient:
    """Answers every call with the same canned pages, or raises the canned error."""

    pages: list[SearchResult]
    error: SearchError | None = None
    searches: list[str] = field(default_factory=list[str])

    async def search(self, queries: list[str]) -> list[SearchResult]:
        """Record the searches and return the canned pages, or raise the canned error."""
        self.searches.extend(queries)

        if self.error is not None:
            raise self.error

        return list(self.pages)
