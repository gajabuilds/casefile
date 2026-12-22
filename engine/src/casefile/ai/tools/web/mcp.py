"""Our MCP client for Tavily: the only code that calls Tavily, and the only code with its key.

The web tools say which Tavily tool to call, and with what. This module connects, runs the calls
at once, and checks each answer. Any provider with an MCP server could take Tavily's place here,
with a new address and key, and the tools wouldn't change.
"""

import asyncio
from collections.abc import Generator

import httpx2
from mcp import Client
from mcp.types import CallToolResult

from casefile.config import settings
from casefile.errors import SearchError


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


async def call_tavily(tool: str, calls: list[dict[str, object]]) -> list[dict[str, object]]:
    """Run every call of one Tavily tool at once, over one connection, and return each answer.

    Each call is the tool's arguments. The answers come back in the order of the calls. Raises
    SearchError when the key is not set, or when a call fails or sends no answer back.
    """
    async with connect_to_tavily() as client:
        requests = [client.call_tool(tool, arguments) for arguments in calls]
        tool_results = await asyncio.gather(*requests)

    return [read_answer(tool, tool_result) for tool_result in tool_results]


def connect_to_tavily() -> Client:
    """A client for Tavily's MCP server, or SearchError when TAVILY_API_KEY is not set.

    It connects only when the caller enters it: async with connect_to_tavily() as client.
    """
    auth = TavilyKeyAuth(read_api_key())
    return Client(settings.tavily_mcp_url, auth=auth)


def read_api_key() -> str:
    """Return the Tavily key, or raise SearchError when it is not set."""
    if settings.tavily_api_key is None:
        message = "Tavily can't be reached: TAVILY_API_KEY is not set"
        raise SearchError(message)

    return settings.tavily_api_key.get_secret_value()


def read_answer(tool: str, tool_result: CallToolResult) -> dict[str, object]:
    """One call's answer, or SearchError when the tool reported an error or sent nothing back."""
    if tool_result.is_error:
        message = f"Tavily's {tool} tool returned an error"
        raise SearchError(message)

    if tool_result.structured_content is None:
        message = f"Tavily's {tool} tool returned no answer"
        raise SearchError(message)

    return tool_result.structured_content
