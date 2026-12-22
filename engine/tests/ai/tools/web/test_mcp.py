"""Tests for our MCP client for Tavily: the key it needs, how it sends it, how it checks answers."""

import httpx2
import pytest
from mcp.types import CallToolResult, TextContent

from casefile.ai.tools.web import mcp
from casefile.ai.tools.web.mcp import TavilyKeyAuth, call_tavily, read_answer
from casefile.config import Settings
from casefile.errors import SearchError

TOOL = "tavily_search"


def make_tool_result(*, structured: dict[str, object] | None, is_error: bool) -> CallToolResult:
    """An answer from one of Tavily's tools, as the MCP server sends it."""
    return CallToolResult(
        content=[TextContent(type="text", text="{}")],
        structured_content=structured,
        is_error=is_error,
    )


async def test_call_tavily_fails_before_connecting_when_the_key_is_not_set(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setattr(mcp, "settings", Settings(tavily_api_key=None))

    with pytest.raises(SearchError, match="TAVILY_API_KEY is not set"):
        await call_tavily(TOOL, [{"query": "SAMA KYC"}])


async def test_call_tavily_fails_before_connecting_when_the_key_is_empty(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    # .env.example ships the line as "TAVILY_API_KEY=", so an empty value means it is not set.
    monkeypatch.setenv("TAVILY_API_KEY", "")
    monkeypatch.setattr(mcp, "settings", Settings())

    with pytest.raises(SearchError, match="TAVILY_API_KEY is not set"):
        await call_tavily(TOOL, [{"query": "SAMA KYC"}])


def test_tavily_key_auth_sends_the_key_as_a_bearer_token_in_a_header() -> None:
    request = httpx2.Request("POST", "https://mcp.tavily.com/mcp/")

    sent = next(TavilyKeyAuth("tvly-test-key").auth_flow(request))

    assert sent.headers["Authorization"] == "Bearer tvly-test-key"
    assert "tvly-test-key" not in str(sent.url)


def test_read_answer_returns_the_tools_answer() -> None:
    structured: dict[str, object] = {"query": "SAMA KYC", "results": []}
    tool_result = make_tool_result(structured=structured, is_error=False)

    answer = read_answer(TOOL, tool_result)

    assert answer == structured


def test_read_answer_fails_when_the_tool_reports_an_error() -> None:
    tool_result = make_tool_result(structured=None, is_error=True)

    with pytest.raises(SearchError, match="tavily_search tool returned an error"):
        read_answer(TOOL, tool_result)


def test_read_answer_fails_when_the_tool_sends_no_answer() -> None:
    tool_result = make_tool_result(structured=None, is_error=False)

    with pytest.raises(SearchError, match="tavily_search tool returned no answer"):
        read_answer(TOOL, tool_result)
