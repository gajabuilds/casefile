"""Tests for step 4, Extract requirements: each area's requirements, quoted from its saved pages."""

import pytest

from casefile.builder.extract_requirements import main as extract
from casefile.builder.extract_requirements.main import extract_requirements
from casefile.config import settings
from casefile.errors import AIError
from casefile.pipeline import Research, ResearchArea, Source
from casefile.store import file_store
from casefile.store.file_store import page_copy_path
from tests.factories import (
    ADDRESS_PAGE,
    IDENTITY_PAGE,
    make_found_requirement,
    make_found_requirements,
    make_requirement,
    make_research,
    make_rule_page_text,
)
from tests.fakes.model_client import FakeModelClient

PIPELINE_ID = "pip_test"

# A rule the address page states, which the model lists for the address area.
ADDRESS_RULE = "Banks shall record the national address of every customer on opening."

# A rule that opens a list with a colon: its opening words alone prove nothing.
LIST_OPENING = "Banks must not deal with persons who are"
LIST_RULE = f"{LIST_OPENING}: • designated by the United Nations • listed by the authority."
WHOLE_LIST_QUOTE = f"{LIST_OPENING}: designated by the United Nations"


async def test_extract_requirements_lists_each_areas_requirements_with_their_page(
    fake_model: FakeModelClient,
) -> None:
    await save_copy(IDENTITY_PAGE.url, make_rule_page_text())
    fake_model.answers.append(make_found_requirements())

    extracted = await extract_requirements(PIPELINE_ID, make_research())

    assert extracted.areas[0].requirements == [make_requirement()]
    assert extracted.areas[0].sources == make_research().areas[0].sources


async def test_extract_requirements_sends_the_saved_page_between_markers_with_its_areas(
    fake_model: FakeModelClient,
) -> None:
    await save_copy(IDENTITY_PAGE.url, make_rule_page_text())
    fake_model.answers.append(make_found_requirements())

    await extract_requirements(PIPELINE_ID, make_research())

    content = fake_model.questions[0].content
    assert f'<page url="{IDENTITY_PAGE.url}">\n{make_rule_page_text()}\n</page>' in content
    assert "- identity: Saudi rules require identity checks." in content
    assert "Country: SA" in content


async def test_extract_requirements_reads_a_page_two_areas_share_once_for_both(
    fake_model: FakeModelClient,
) -> None:
    await save_copy(IDENTITY_PAGE.url, f"{ADDRESS_RULE} {make_rule_page_text()}")
    address = make_found_requirement("address", quote=ADDRESS_RULE)
    fake_model.answers.append(make_found_requirements(make_found_requirement(), address))

    extracted = await extract_requirements(PIPELINE_ID, research_sharing_one_page())

    assert len(fake_model.questions) == 1
    assert [requirement.quote for requirement in extracted.areas[0].requirements] == [
        make_requirement().quote
    ]
    assert [requirement.quote for requirement in extracted.areas[1].requirements] == [ADDRESS_RULE]


async def test_extract_requirements_reads_every_page_and_keeps_each_ones_link(
    fake_model: FakeModelClient,
) -> None:
    await save_copy(IDENTITY_PAGE.url, make_rule_page_text())
    await save_copy(ADDRESS_PAGE.url, f"{ADDRESS_RULE} {make_rule_page_text()}")
    fake_model.answers.append(make_found_requirements())
    fake_model.answers.append(
        make_found_requirements(make_found_requirement("address", quote=ADDRESS_RULE))
    )

    extracted = await extract_requirements(PIPELINE_ID, research_with_two_pages())

    assert extracted.areas[0].requirements == [make_requirement()]
    assert extracted.areas[1].requirements[0].url == ADDRESS_PAGE.url


async def test_extract_requirements_drops_a_requirement_whose_quote_is_not_on_the_saved_page(
    fake_model: FakeModelClient,
) -> None:
    await save_copy(IDENTITY_PAGE.url, make_rule_page_text())
    invented = make_found_requirement(quote="Banks shall collect two utility bills from customers")
    fake_model.answers.append(make_found_requirements(invented, make_found_requirement()))

    extracted = await extract_requirements(PIPELINE_ID, make_research())

    assert extracted.areas[0].requirements == [make_requirement()]


async def test_extract_requirements_drops_a_requirement_for_an_area_the_page_is_not_for(
    fake_model: FakeModelClient,
) -> None:
    await save_copy(IDENTITY_PAGE.url, make_rule_page_text())
    fake_model.answers.append(make_found_requirements(make_found_requirement("sanctions")))

    extracted = await extract_requirements(PIPELINE_ID, make_research())

    assert extracted.areas[0].requirements == []


async def test_extract_requirements_keeps_only_the_first_requirements_of_an_area_up_to_the_limit(
    fake_model: FakeModelClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    one_per_area = settings.model_copy(update={"requirements_per_area": 1})
    monkeypatch.setattr(extract, "settings", one_per_area)
    await save_copy(IDENTITY_PAGE.url, f"{ADDRESS_RULE} {make_rule_page_text()}")
    second = make_found_requirement(quote=ADDRESS_RULE)
    fake_model.answers.append(make_found_requirements(make_found_requirement(), second))

    extracted = await extract_requirements(PIPELINE_ID, make_research())

    assert extracted.areas[0].requirements == [make_requirement()]


async def test_extract_requirements_replaces_the_requirements_of_an_earlier_reading(
    fake_model: FakeModelClient,
) -> None:
    await save_copy(IDENTITY_PAGE.url, make_rule_page_text())
    fake_model.answers.append(make_found_requirements())
    research = make_research()
    area = research.areas[0].model_copy(update={"requirements": [make_requirement()]})
    read_before = research.model_copy(update={"areas": [area]})

    extracted = await extract_requirements(PIPELINE_ID, read_before)

    assert extracted.areas[0].requirements == [make_requirement()]


async def test_extract_requirements_raises_when_the_model_fails(
    fake_model: FakeModelClient,
) -> None:
    await save_copy(IDENTITY_PAGE.url, make_rule_page_text())
    fake_model.error = AIError("deepseek: returned no answer in 2 attempts")

    with pytest.raises(AIError):
        await extract_requirements(PIPELINE_ID, make_research())


async def test_extract_requirements_asks_again_when_a_quote_stops_before_its_list(
    fake_model: FakeModelClient,
) -> None:
    await save_copy(IDENTITY_PAGE.url, f"{LIST_RULE} {make_rule_page_text()}")
    fake_model.answers.append(make_found_requirements(make_found_requirement(quote=LIST_OPENING)))
    fake_model.answers.append(
        make_found_requirements(make_found_requirement(quote=WHOLE_LIST_QUOTE))
    )

    extracted = await extract_requirements(PIPELINE_ID, make_research())

    retry = fake_model.questions[1].content
    assert f'stop at a colon, before the list they open: "{LIST_OPENING}"' in retry
    assert [requirement.quote for requirement in extracted.areas[0].requirements] == [
        WHOLE_LIST_QUOTE
    ]


async def test_extract_requirements_asks_once_when_every_quote_holds_its_list(
    fake_model: FakeModelClient,
) -> None:
    await save_copy(IDENTITY_PAGE.url, f"{LIST_RULE} {make_rule_page_text()}")
    fake_model.answers.append(
        make_found_requirements(make_found_requirement(quote=WHOLE_LIST_QUOTE))
    )

    await extract_requirements(PIPELINE_ID, make_research())

    assert len(fake_model.questions) == 1


async def test_extract_requirements_keeps_a_quote_still_cut_after_its_retries(
    fake_model: FakeModelClient,
) -> None:
    await save_copy(IDENTITY_PAGE.url, f"{LIST_RULE} {make_rule_page_text()}")
    cut_answer = make_found_requirements(make_found_requirement(quote=LIST_OPENING))
    fake_model.answers.extend([cut_answer, cut_answer])

    extracted = await extract_requirements(PIPELINE_ID, make_research())

    assert len(fake_model.questions) == 1 + settings.extract_retries
    assert [requirement.quote for requirement in extracted.areas[0].requirements] == [LIST_OPENING]


async def save_copy(url: str, text: str) -> None:
    """Save a page's copy where step 3 saves it."""
    await file_store.files.save_text(page_copy_path(PIPELINE_ID, url), text)


def research_sharing_one_page() -> Research:
    """make_research(), and an address area confirmed with the identity area's page."""
    research = make_research()
    address = ResearchArea(
        area="address",
        reason="Saudi rules require a national address.",
        sources=research.areas[0].sources,
    )
    return research.model_copy(update={"areas": [*research.areas, address]})


def research_with_two_pages() -> Research:
    """make_research(), and an address area with a page of its own."""
    research = make_research()
    page = Source(url=ADDRESS_PAGE.url, title=ADDRESS_PAGE.title, reason="SAMA's rules.")
    address = ResearchArea(
        area="address", reason="Saudi rules require a national address.", sources=[page]
    )
    return research.model_copy(update={"areas": [*research.areas, address]})
