"""Tests for the page reader: what it asks Tavily's extract tool, and the texts it gives back."""

import pytest

from casefile.ai.tools.web import page_reader
from casefile.ai.tools.web.page_reader import TavilyPageReader, extract_arguments
from tests.fakes.tavily import FakeTavily

URL = "https://rulebook.sama.gov.sa/en/account-opening-rules"
MISSING_URL = "https://rulebook.sama.gov.sa/en/national-address"
TEXT = "Account Opening Rules. Banks shall verify the identity of every customer."

# As Tavily answers: pages it read, pages it couldn't, and fields the engine doesn't use.
TAVILY_ANSWER: dict[str, object] = {
    "results": [{"url": URL, "title": "Account Opening Rules", "raw_content": TEXT}],
    "failed_results": [{"url": MISSING_URL, "error": "404 page not found"}],
    "response_time": 6.27,
}


def use_tavily(monkeypatch: pytest.MonkeyPatch, answer: dict[str, object]) -> FakeTavily:
    """Tavily's extract tool, answering every call with this answer."""
    fake = FakeTavily(answer=answer)
    monkeypatch.setattr(page_reader, "call_tavily", fake)
    return fake


async def test_read_returns_each_page_read_by_its_link_and_leaves_out_the_failed_ones(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    use_tavily(monkeypatch, TAVILY_ANSWER)

    texts = await TavilyPageReader().read([URL, MISSING_URL])

    assert texts == {URL: TEXT}


async def test_read_keeps_a_page_opened_with_no_text_as_empty(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    use_tavily(monkeypatch, {"results": [{"url": URL, "raw_content": None}]})

    texts = await TavilyPageReader().read([URL])

    assert texts == {URL: ""}


async def test_read_sends_at_most_twenty_links_in_one_call(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    fake = use_tavily(monkeypatch, {"results": []})
    urls = [f"https://rulebook.sama.gov.sa/en/page-{number}" for number in range(21)]

    await TavilyPageReader().read(urls)

    sent = [call.arguments for call in fake.calls]
    assert sent == [extract_arguments(urls[:20]), extract_arguments(urls[20:])]
    assert {call.tool for call in fake.calls} == {"tavily_extract"}


def test_extract_arguments_ask_for_the_links_as_plain_text() -> None:
    arguments = extract_arguments([URL, MISSING_URL])

    assert arguments == {"urls": [URL, MISSING_URL], "format": "text"}
