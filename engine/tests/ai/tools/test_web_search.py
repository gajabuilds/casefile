"""Tests for the web search's MCP client: how it reads Tavily's answers. No test reaches the web."""

import pytest
from mcp.types import CallToolResult, TextContent

from casefile.ai.tools import web_search
from casefile.ai.tools.web_search import (
    SearchResult,
    TavilyMcpClient,
    read_results,
    search_arguments,
)
from casefile.config import Settings
from casefile.errors import SearchError

PAGE = SearchResult(
    url="https://rulebook.sama.gov.sa/en/23-know-your-customer-requirements",
    title="2.3 Know Your Customer Requirements | SAMA Rulebook",
    content="The general rules for Know Your Customer (KYC) are set out in...",
)

# A page as Tavily sends it: with fields the engine does not use, such as its score.
TAVILY_PAGE = {**PAGE.model_dump(), "score": 0.83}


def make_tool_result(*, structured: dict[str, object] | None, is_error: bool) -> CallToolResult:
    """An answer from the search tool, as the MCP server sends it."""
    return CallToolResult(
        content=[TextContent(type="text", text="{}")],
        structured_content=structured,
        is_error=is_error,
    )


def test_read_results_returns_each_page_found() -> None:
    structured: dict[str, object] = {"query": "SAMA KYC", "results": [TAVILY_PAGE]}
    answer = make_tool_result(structured=structured, is_error=False)

    pages = read_results(answer)

    assert pages == [PAGE]


def test_read_results_fails_when_the_search_tool_reports_an_error() -> None:
    answer = make_tool_result(structured=None, is_error=True)

    with pytest.raises(SearchError, match="returned an error"):
        read_results(answer)


def test_read_results_fails_when_the_answer_has_no_results() -> None:
    answer = make_tool_result(structured=None, is_error=False)

    with pytest.raises(SearchError, match="returned no results"):
        read_results(answer)


def test_search_arguments_keep_the_configured_number_of_pages() -> None:
    arguments = search_arguments("SAMA KYC customer identification", sites=[])

    assert arguments["query"] == "SAMA KYC customer identification"
    assert arguments["max_results"] == web_search.settings.results_per_search


def test_search_arguments_keep_the_search_to_the_sites_given() -> None:
    arguments = search_arguments("SAMA KYC", sites=["sama.gov.sa", "cma.org.sa"])

    assert arguments["include_domains"] == ["sama.gov.sa", "cma.org.sa"]


def test_search_arguments_search_the_whole_web_when_no_site_is_given() -> None:
    arguments = search_arguments("SAMA KYC", sites=[])

    assert "include_domains" not in arguments


async def test_search_fails_before_connecting_when_the_key_is_not_set(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setattr(web_search, "settings", Settings(tavily_api_key=None))

    with pytest.raises(SearchError, match="TAVILY_API_KEY is not set"):
        await TavilyMcpClient().search(["SAMA KYC"], sites=[])


async def test_search_fails_before_connecting_when_the_key_is_empty(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    # .env.example ships the line as "TAVILY_API_KEY=", so an empty value means it is not set.
    monkeypatch.setenv("TAVILY_API_KEY", "")
    monkeypatch.setattr(web_search, "settings", Settings())

    with pytest.raises(SearchError, match="TAVILY_API_KEY is not set"):
        await TavilyMcpClient().search(["SAMA KYC"], sites=[])
