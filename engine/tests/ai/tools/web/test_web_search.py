"""Tests for the web search: what it asks Tavily's search tool, and the pages it gives back."""

import pytest

from casefile.ai.tools.web import web_search
from casefile.ai.tools.web.web_search import SearchResult, TavilyWebSearch, search_arguments
from tests.fakes.tavily import FakeTavily

PAGE = SearchResult(
    url="https://rulebook.sama.gov.sa/en/23-know-your-customer-requirements",
    title="2.3 Know Your Customer Requirements | SAMA Rulebook",
    content="The general rules for Know Your Customer (KYC) are set out in...",
)

# A search's answer as Tavily sends it: with fields the engine does not use, such as the score.
TAVILY_ANSWER: dict[str, object] = {
    "query": "SAMA KYC",
    "results": [{**PAGE.model_dump(), "score": 0.83}],
}


@pytest.fixture
def fake_tavily(monkeypatch: pytest.MonkeyPatch) -> FakeTavily:
    """Tavily's search tool, answering every search with one page."""
    fake = FakeTavily(answer=TAVILY_ANSWER)
    monkeypatch.setattr(web_search, "call_tavily", fake)
    return fake


async def test_search_returns_the_pages_every_search_found_in_order(
    fake_tavily: FakeTavily,
) -> None:
    pages = await TavilyWebSearch().search(["SAMA KYC", "SAMA address"], sites=["sama.gov.sa"])

    assert pages == [PAGE, PAGE]


async def test_search_runs_each_query_on_the_search_tool(fake_tavily: FakeTavily) -> None:
    await TavilyWebSearch().search(["SAMA KYC", "SAMA address"], sites=[])

    tools = [call.tool for call in fake_tavily.calls]
    queries = [call.arguments["query"] for call in fake_tavily.calls]
    assert tools == ["tavily_search", "tavily_search"]
    assert queries == ["SAMA KYC", "SAMA address"]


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
