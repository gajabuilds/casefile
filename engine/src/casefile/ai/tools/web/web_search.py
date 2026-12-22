"""The only code that searches the web: Tavily's search tool, called through our MCP client.

Steps use it through the WebSearch protocol, so tests can swap in a fake.
"""

from typing import Protocol

from pydantic import BaseModel

from casefile.ai.tools.web.mcp import call_tavily
from casefile.config import settings

# The tool on Tavily's MCP server that runs one web search.
SEARCH_TOOL = "tavily_search"

# Basic depth costs one Tavily credit per search; advanced costs two.
SEARCH_DEPTH = "basic"


class SearchResult(BaseModel):
    """One page a search found: its address, its title and a short piece of its text."""

    url: str
    title: str
    content: str


class SearchAnswer(BaseModel):
    """What the search tool returns for one search. The fields not used here are ignored."""

    results: list[SearchResult]


class WebSearch(Protocol):
    """Runs web searches and returns the pages they found."""

    async def search(self, queries: list[str], *, sites: list[str]) -> list[SearchResult]:
        """Run every search at once, only on these sites, or on the whole web when there are none.

        Returns the pages they found, in the order of the searches.
        """
        ...


class TavilyWebSearch:
    """The WebSearch used in the running engine: Tavily's search tool."""

    async def search(self, queries: list[str], *, sites: list[str]) -> list[SearchResult]:
        """Run every search at once, only on these sites, or on the whole web when there are none.

        Returns the pages they found, in the order of the searches.
        """
        calls = [search_arguments(query, sites=sites) for query in queries]
        answers = await call_tavily(SEARCH_TOOL, calls)

        pages: list[SearchResult] = []
        for answer in answers:
            search_answer = SearchAnswer.model_validate(answer)
            pages.extend(search_answer.results)

        return pages


def search_arguments(query: str, *, sites: list[str]) -> dict[str, object]:
    """The search tool's arguments for one search, kept to the sites when there are any."""
    arguments: dict[str, object] = {
        "query": query,
        "max_results": settings.results_per_search,
        "search_depth": SEARCH_DEPTH,
    }

    if sites:
        arguments["include_domains"] = sites

    return arguments


# The one client every step uses. Steps reach it as web_search.search_client, so tests can swap it.
search_client: WebSearch = TavilyWebSearch()
