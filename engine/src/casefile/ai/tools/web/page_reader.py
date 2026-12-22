"""The only code that reads a web page's text: Tavily's extract tool, called through our MCP client.

Steps use it through the PageReader protocol, so tests can swap in a fake.
"""

from itertools import batched
from typing import Protocol

from pydantic import BaseModel

from casefile.ai.tools.web.mcp import call_tavily

# The tool on Tavily's MCP server that reads the text of pages.
EXTRACT_TOOL = "tavily_extract"

# Tavily's extract tool reads at most 20 links in one call.
LINKS_PER_CALL = 20

# Plain text, not markdown, so a quote the model later copies from a page matches the saved copy
# word for word, with no link or bold markup in between.
TEXT_FORMAT = "text"


class ExtractedPage(BaseModel):
    """One page the extract tool read. The fields not used here, such as images, are ignored."""

    url: str
    raw_content: str | None


class ExtractAnswer(BaseModel):
    """What the extract tool returns for one call. Pages it couldn't open aren't in results."""

    results: list[ExtractedPage]


class PageReader(Protocol):
    """Reads the text of web pages."""

    async def read(self, urls: list[str]) -> dict[str, str]:
        """Read every page at once, and return each page's text by its link.

        A page the reader couldn't open, such as a link that answers 404, is left out.
        """
        ...


class TavilyPageReader:
    """The PageReader used in the running engine: Tavily's extract tool."""

    async def read(self, urls: list[str]) -> dict[str, str]:
        """Read every page at once, and return each page's text by its link.

        A page the reader couldn't open, such as a link that answers 404, is left out.
        """
        batches = [list(batch) for batch in batched(urls, LINKS_PER_CALL)]
        calls = [extract_arguments(batch) for batch in batches]
        answers = await call_tavily(EXTRACT_TOOL, calls)

        texts: dict[str, str] = {}
        for answer in answers:
            texts.update(read_texts(answer))

        return texts


def extract_arguments(urls: list[str]) -> dict[str, object]:
    """The extract tool's arguments for one call: the links, read as plain text."""
    return {"urls": urls, "format": TEXT_FORMAT}


def read_texts(answer: dict[str, object]) -> dict[str, str]:
    """Each page's text in one call's answer, by its link. Pages it couldn't open aren't in it."""
    extract_answer = ExtractAnswer.model_validate(answer)

    texts: dict[str, str] = {}
    for page in extract_answer.results:
        # A page opened with no text at all is kept, empty, so the Readable page guardrail
        # blocks it as too short, rather than as a page that couldn't be opened.
        texts[page.url] = page.raw_content if page.raw_content is not None else ""

    return texts


# The one reader every step uses. Steps reach it as page_reader.reader_client, so tests can swap it.
reader_client: PageReader = TavilyPageReader()
