"""The only code that searches the web. It calls Tavily's search tool as an MCP client.

Any search provider with an MCP server can take Tavily's place without changing the steps.
"""

import asyncio
from collections.abc import Generator
from typing import Protocol

import httpx2
from mcp import Client
from mcp.types import CallToolResult
from pydantic import BaseModel

from casefile.config import settings
from casefile.errors import SearchError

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


class WebSearchClient(Protocol):
    """Runs web searches and returns the pages they found."""

    async def search(self, queries: list[str], *, sites: list[str]) -> list[SearchResult]:
        """Run every search at once, only on these sites, or on the whole web when there are none.

        Returns the pages they found, in the order of the searches.
        """
        ...


class TavilyMcpClient:
    """The WebSearchClient used in the running engine: Tavily's search tool, over MCP."""

    async def search(self, queries: list[str], *, sites: list[str]) -> list[SearchResult]:
        """Run every search at once, only on these sites, or on the whole web when there are none.

        Returns the pages they found, in the order of the searches.
        """
        auth = TavilyKeyAuth(read_api_key())
        arguments = [search_arguments(query, sites=sites) for query in queries]

        async with Client(settings.tavily_mcp_url, auth=auth) as client:
            calls = [client.call_tool(SEARCH_TOOL, argument) for argument in arguments]
            tool_results = await asyncio.gather(*calls)

        pages: list[SearchResult] = []
        for tool_result in tool_results:
            pages.extend(read_results(tool_result))

        return pages


class TavilyKeyAuth(httpx2.Auth):
    """Sends the Tavily key in a header, so it never shows in a url or a log line."""

    def __init__(self, api_key: str) -> None:
        """Keep the key for every request to the MCP server."""
        self.api_key = api_key

    def auth_flow(
        self, request: httpx2.Request
    ) -> Generator[httpx2.Request, httpx2.Response, None]:
        """Add the key to the request."""
        request.headers["Authorization"] = f"Bearer {self.api_key}"
        yield request


def read_api_key() -> str:
    """Return the Tavily key, or raise SearchError when it is not set."""
    if settings.tavily_api_key is None:
        message = "the web search can't run: TAVILY_API_KEY is not set"
        raise SearchError(message)

    return settings.tavily_api_key.get_secret_value()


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


def read_results(tool_result: CallToolResult) -> list[SearchResult]:
    """The pages in one search's answer. A failed search raises SearchError, never returns []."""
    if tool_result.is_error:
        message = f"the web search failed: {SEARCH_TOOL} returned an error"
        raise SearchError(message)

    if tool_result.structured_content is None:
        message = f"the web search failed: {SEARCH_TOOL} returned no results"
        raise SearchError(message)

    answer = SearchAnswer.model_validate(tool_result.structured_content)
    return answer.results


# The one client every step uses. Steps reach it as web_search.search_client, so tests can swap it.
search_client: WebSearchClient = TavilyMcpClient()
