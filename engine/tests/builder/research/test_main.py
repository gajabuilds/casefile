"""Tests for research_sources(): step 2, which finds the KYC areas and official pages for each."""

import pytest

from casefile.api.routes.builder.setup_pipeline.models import PipelineRequest
from casefile.builder.research.main import research_sources
from casefile.builder.research.schema import SearchPlan, SourcePicks
from casefile.config import settings
from casefile.errors import AIError, SearchError
from casefile.pipeline import Research, ResearchArea, Source
from tests.factories import (
    ADDRESS_PAGE,
    IDENTITY_PAGE,
    INTENT,
    make_found_pages,
    make_pick,
    make_picks,
    make_planned_area,
    make_search_plan,
)
from tests.fakes.model_client import FakeModelClient
from tests.fakes.web_search import FakeWebSearchClient

REQUEST = PipelineRequest(
    country="SA",
    customer="individual",
    product="investment account",
    instruction="Onboard Saudi investors with identity and address checks.",
)

ONLY_IDENTITY_PICKED = SourcePicks(picks=[make_pick("identity", url=IDENTITY_PAGE.url)])


@pytest.fixture(autouse=True)
def found_pages(fake_search: FakeWebSearchClient) -> None:
    """Every search in this file finds the identity page and the address page."""
    fake_search.pages.extend(make_found_pages())


async def test_returns_each_area_with_the_pages_picked_for_it(fake_model: FakeModelClient) -> None:
    fake_model.answers.extend([make_search_plan(), make_picks()])

    research = await research_sources(REQUEST)

    assert research == Research(
        intent=INTENT,
        areas=[
            ResearchArea(
                area="identity",
                reason="Saudi rules require identity checks.",
                sources=[
                    Source(
                        url=IDENTITY_PAGE.url,
                        title=IDENTITY_PAGE.title,
                        reason="SAMA's official rules on identity.",
                    )
                ],
            ),
            ResearchArea(
                area="address",
                reason="Saudi rules require address checks.",
                sources=[
                    Source(
                        url=ADDRESS_PAGE.url,
                        title=ADDRESS_PAGE.title,
                        reason="SAMA's official rules on address.",
                    )
                ],
            ),
        ],
    )


async def test_accepts_whichever_areas_the_model_picks(fake_model: FakeModelClient) -> None:
    only_identity = SearchPlan(
        intent=INTENT, areas=[make_planned_area("identity", queries=["SAMA KYC identity"])]
    )
    fake_model.answers.extend([only_identity, ONLY_IDENTITY_PICKED])

    research = await research_sources(REQUEST)

    assert [area.area for area in research.areas] == ["identity"]


async def test_asks_again_naming_the_areas_with_no_searches(fake_model: FakeModelClient) -> None:
    incomplete = make_search_plan(empty_areas=("income",))
    fake_model.answers.extend([incomplete, make_search_plan(), make_picks()])

    await research_sources(REQUEST)

    retry = fake_model.questions[1].content
    assert "Your last plan was incomplete: income has no searches." in retry


async def test_asks_again_when_the_plan_has_no_areas(fake_model: FakeModelClient) -> None:
    no_areas = SearchPlan(intent=INTENT, areas=[])
    fake_model.answers.extend([no_areas, make_search_plan(), make_picks()])

    await research_sources(REQUEST)

    assert "Your last plan was incomplete: it has no areas." in fake_model.questions[1].content


async def test_fails_when_the_plan_is_still_incomplete_after_the_retry(
    fake_model: FakeModelClient, fake_search: FakeWebSearchClient
) -> None:
    incomplete = make_search_plan(empty_areas=("income",))
    fake_model.answers.extend([incomplete, incomplete])

    with pytest.raises(AIError, match="income has no searches"):
        await research_sources(REQUEST)

    assert len(fake_model.questions) == 1 + settings.research_retries
    assert fake_search.searches == []


async def test_runs_each_areas_searches_up_to_the_limit(
    fake_model: FakeModelClient, fake_search: FakeWebSearchClient
) -> None:
    queries = [f"SAMA KYC identity {number}" for number in range(settings.searches_per_area + 1)]
    plan = SearchPlan(intent=INTENT, areas=[make_planned_area("identity", queries=queries)])
    fake_model.answers.extend([plan, ONLY_IDENTITY_PICKED])

    await research_sources(REQUEST)

    assert fake_search.searches == queries[: settings.searches_per_area]


async def test_fails_when_the_searches_find_no_page(
    fake_model: FakeModelClient, fake_search: FakeWebSearchClient
) -> None:
    fake_search.pages.clear()
    fake_model.answers.append(make_search_plan())

    with pytest.raises(SearchError):
        await research_sources(REQUEST)

    assert len(fake_model.questions) == 1


async def test_gives_the_model_each_page_once_between_markers(
    fake_model: FakeModelClient, fake_search: FakeWebSearchClient
) -> None:
    fake_search.pages.append(IDENTITY_PAGE)
    fake_model.answers.extend([make_search_plan(), make_picks()])

    await research_sources(REQUEST)

    pick_question = fake_model.questions[1].content
    results = pick_question.split("<results>")[1].split("</results>")[0]
    assert results.count(IDENTITY_PAGE.url) == 1
    assert ADDRESS_PAGE.url in results


async def test_drops_a_page_the_searches_did_not_find(fake_model: FakeModelClient) -> None:
    from_memory = make_pick("address", url="https://www.sama.gov.sa/made-up-page")
    picks = SourcePicks(picks=[*make_picks().picks, from_memory])
    fake_model.answers.extend([make_search_plan(), picks])

    research = await research_sources(REQUEST)

    address_urls = [source.url for source in research.areas[1].sources]
    assert address_urls == [ADDRESS_PAGE.url]


async def test_drops_a_pick_for_an_area_the_plan_does_not_have(fake_model: FakeModelClient) -> None:
    other_area = make_pick("sanctions_screening", url=IDENTITY_PAGE.url)
    picks = SourcePicks(picks=[*make_picks().picks, other_area])
    fake_model.answers.extend([make_search_plan(), picks])

    research = await research_sources(REQUEST)

    assert [area.area for area in research.areas] == ["identity", "address"]


async def test_asks_again_naming_the_areas_left_with_no_page(fake_model: FakeModelClient) -> None:
    from_memory = make_pick("address", url="https://www.sama.gov.sa/made-up-page")
    incomplete = SourcePicks(picks=[make_pick("identity", url=IDENTITY_PAGE.url), from_memory])
    fake_model.answers.extend([make_search_plan(), incomplete, make_picks()])

    research = await research_sources(REQUEST)

    retry = fake_model.questions[2].content
    assert "Your last picks were incomplete: address has no page." in retry
    assert research.areas[1].sources[0].url == ADDRESS_PAGE.url


async def test_fails_when_an_area_still_has_no_page_after_the_retry(
    fake_model: FakeModelClient,
) -> None:
    fake_model.answers.extend([make_search_plan(), ONLY_IDENTITY_PICKED, ONLY_IDENTITY_PICKED])

    with pytest.raises(AIError, match="address has no page"):
        await research_sources(REQUEST)

    assert len(fake_model.questions) == 1 + 1 + settings.research_retries


async def test_asks_the_mid_model_both_times(fake_model: FakeModelClient) -> None:
    fake_model.answers.extend([make_search_plan(), make_picks()])

    await research_sources(REQUEST)

    models = [question.model for question in fake_model.questions]
    assert models == [settings.model_mid, settings.model_mid]


async def test_puts_the_admins_words_between_markers(fake_model: FakeModelClient) -> None:
    fake_model.answers.extend([make_search_plan(), make_picks()])

    await research_sources(REQUEST)

    plan_question = fake_model.questions[0].content
    expected = "<request>\nOnboard Saudi investors with identity and address checks.\n</request>"
    assert expected in plan_question
    assert "Country: SA" in plan_question
