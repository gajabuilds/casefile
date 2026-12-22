"""Tests for step 3, Save pages: which pages get a saved copy, and why the others are blocked."""

from pathlib import Path

import pytest

from casefile.builder.save_pages.main import save_pages
from casefile.config import settings
from casefile.errors import SearchError
from casefile.pipeline import PageProblem, Research, ResearchArea, Source, SourceStatus
from casefile.store.file_store import page_copy_path
from tests.factories import INTENT, make_page_text
from tests.fakes.page_reader import FakePageReader

PIPELINE_ID = "pip_test"
IDENTITY_URL = "https://rulebook.sama.gov.sa/en/account-opening-rules"
ADDRESS_URL = "https://rulebook.sama.gov.sa/en/national-address-rules"


async def test_save_pages_saves_a_copy_of_each_readable_page_and_marks_it_saved(
    fake_reader: FakePageReader, saved_files: Path
) -> None:
    fake_reader.texts[IDENTITY_URL] = make_page_text()
    research = make_research(identity=[make_page(IDENTITY_URL)])

    saved = await save_pages(PIPELINE_ID, research)

    page = saved.areas[0].sources[0]
    copy = saved_files / page_copy_path(PIPELINE_ID, IDENTITY_URL)
    assert page.status == "saved"
    assert page.problem is None
    assert copy.read_text(encoding="utf-8") == make_page_text()


async def test_save_pages_blocks_a_page_the_reader_could_not_open_and_saves_no_copy(
    saved_files: Path,
) -> None:
    research = make_research(identity=[make_page(IDENTITY_URL)])

    saved = await save_pages(PIPELINE_ID, research)

    page = saved.areas[0].sources[0]
    assert page.status == "blocked"
    assert page.problem == "unreachable"
    assert list(saved_files.rglob("*.txt")) == []


@pytest.mark.parametrize(
    ("word_count", "problem"),
    [
        pytest.param(settings.page_min_words - 1, "too_short", id="one-word-too-few"),
        pytest.param(settings.page_max_words + 1, "too_long", id="one-word-too-many"),
    ],
)
async def test_save_pages_blocks_a_page_the_guardrails_fail(
    fake_reader: FakePageReader, word_count: int, problem: PageProblem
) -> None:
    fake_reader.texts[IDENTITY_URL] = make_page_text(word_count)
    research = make_research(identity=[make_page(IDENTITY_URL)])

    saved = await save_pages(PIPELINE_ID, research)

    page = saved.areas[0].sources[0]
    assert page.status == "blocked"
    assert page.problem == problem


@pytest.mark.parametrize(
    "word_count",
    [
        pytest.param(settings.page_min_words, id="the-fewest-words-allowed"),
        pytest.param(settings.page_max_words, id="the-most-words-allowed"),
    ],
)
async def test_save_pages_saves_a_page_right_at_a_guardrails_limit(
    fake_reader: FakePageReader, word_count: int
) -> None:
    fake_reader.texts[IDENTITY_URL] = make_page_text(word_count)
    research = make_research(identity=[make_page(IDENTITY_URL)])

    saved = await save_pages(PIPELINE_ID, research)

    assert saved.areas[0].sources[0].status == "saved"


async def test_save_pages_reads_a_link_once_when_two_areas_share_it(
    fake_reader: FakePageReader,
) -> None:
    fake_reader.texts[IDENTITY_URL] = make_page_text()
    research = make_research(
        identity=[make_page(IDENTITY_URL)],
        address=[make_page(IDENTITY_URL)],
    )

    saved = await save_pages(PIPELINE_ID, research)

    assert fake_reader.reads == [[IDENTITY_URL]]
    assert saved.areas[0].sources[0].status == "saved"
    assert saved.areas[1].sources[0].status == "saved"


async def test_save_pages_reads_only_the_pages_not_saved_yet(
    fake_reader: FakePageReader,
) -> None:
    fake_reader.texts[ADDRESS_URL] = make_page_text()
    saved_page = make_page(IDENTITY_URL, status="saved")
    research = make_research(identity=[saved_page], address=[make_page(ADDRESS_URL)])

    saved = await save_pages(PIPELINE_ID, research)

    assert fake_reader.reads == [[ADDRESS_URL]]
    assert saved.areas[0].sources[0] == saved_page
    assert saved.areas[1].sources[0].status == "saved"


async def test_save_pages_reads_nothing_when_every_page_is_saved(
    fake_reader: FakePageReader,
) -> None:
    research = make_research(identity=[make_page(IDENTITY_URL, status="saved")])

    saved = await save_pages(PIPELINE_ID, research)

    assert fake_reader.reads == []
    assert saved == research


async def test_save_pages_raises_and_saves_no_copy_when_the_reader_fails(
    fake_reader: FakePageReader, saved_files: Path
) -> None:
    fake_reader.texts[IDENTITY_URL] = make_page_text()
    fake_reader.error = SearchError("the page reader failed: tavily_extract returned an error")
    research = make_research(identity=[make_page(IDENTITY_URL)])

    with pytest.raises(SearchError):
        await save_pages(PIPELINE_ID, research)

    assert list(saved_files.rglob("*.txt")) == []


def make_page(url: str, *, status: SourceStatus = "pending") -> Source:
    """A page in the research, as the admin confirmed it, by default not saved yet."""
    return Source(url=url, title=url, reason=None, status=status)


def make_research(*, identity: list[Source], address: list[Source] | None = None) -> Research:
    """Research with these pages for identity, and for address when given."""
    areas = [ResearchArea(area="identity", reason="Saudi rules require it.", sources=identity)]

    if address is not None:
        areas.append(
            ResearchArea(area="address", reason="Saudi rules require it.", sources=address)
        )

    return Research(intent=INTENT, areas=areas)
