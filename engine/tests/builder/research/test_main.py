"""Tests for research_sources(): step 2, which finds the KYC areas and official pages for each."""

import pytest
from structlog.testing import capture_logs

from casefile.api.routes.builder.setup_pipeline.models import PipelineRequest
from casefile.builder.research.main import research_sources
from casefile.builder.research.schema import AskedCheck, SearchPlan, SourcePicks
from casefile.config import settings
from casefile.errors import AIError, SearchError
from casefile.pipeline import Research, ResearchArea
from tests.factories import (
    ADDRESS_PAGE,
    IDENTITY_PAGE,
    INTENT,
    OFFICIAL_SITES,
    PAGE_QUOTES,
    WEB_ADDRESS_PAGE,
    make_found_pages,
    make_pick,
    make_picks,
    make_planned_area,
    make_search_plan,
    make_source,
)
from tests.fakes.model_client import FakeModelClient
from tests.fakes.web_search import FakeWebSearch, Search

REQUEST = PipelineRequest(
    country="SA",
    customer="individual",
    product="investment account",
    instruction="Onboard Saudi investors with identity and address checks.",
)

ONLY_IDENTITY_PICKED = SourcePicks(picks=[make_pick("identity", url=IDENTITY_PAGE.url)])

# A page no search found: the model wrote its url from memory.
MADE_UP_URL = "https://www.sama.gov.sa/made-up-page"

# The address page's words with a capital and a curly apostrophe, as a model may write them.
RESTYLED_QUOTE = "Must record the customer\u2019s national address"


@pytest.fixture(autouse=True)
def found_pages(fake_search: FakeWebSearch) -> None:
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
                sources=[make_source("identity", IDENTITY_PAGE)],
            ),
            ResearchArea(
                area="address",
                reason="Saudi rules require address checks.",
                sources=[make_source("address", ADDRESS_PAGE)],
            ),
        ],
    )


async def test_accepts_whichever_areas_the_model_picks(fake_model: FakeModelClient) -> None:
    only_identity = SearchPlan(
        intent=INTENT,
        asked_checks=[],
        official_sites=OFFICIAL_SITES,
        areas=[make_planned_area("identity", queries=["SAMA KYC identity"])],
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
    no_areas = SearchPlan(intent=INTENT, asked_checks=[], official_sites=OFFICIAL_SITES, areas=[])
    fake_model.answers.extend([no_areas, make_search_plan(), make_picks()])

    await research_sources(REQUEST)

    assert "Your last plan was incomplete: it has no areas." in fake_model.questions[1].content


async def test_asks_again_when_a_check_the_admin_asked_for_has_no_area(
    fake_model: FakeModelClient,
) -> None:
    sanctions_check = AskedCheck(check="screen them against sanctions lists", area="sanctions")
    plan = make_search_plan()
    missing_sanctions = plan.model_copy(update={"asked_checks": [sanctions_check]})
    fake_model.answers.extend([missing_sanctions, make_search_plan(), make_picks()])

    await research_sources(REQUEST)

    retry = fake_model.questions[1].content
    expected = (
        'the admin asked to "screen them against sanctions lists", but sanctions is not an area'
    )
    assert expected in retry


async def test_asks_once_when_every_check_the_admin_asked_for_has_an_area(
    fake_model: FakeModelClient,
) -> None:
    fake_model.answers.extend([make_search_plan(), make_picks()])

    await research_sources(REQUEST)

    asked_prompts = [question.prompt.name for question in fake_model.questions]
    assert asked_prompts == ["research.plan", "research.pick"]


async def test_fails_when_the_plan_is_still_incomplete_after_the_retry(
    fake_model: FakeModelClient, fake_search: FakeWebSearch
) -> None:
    incomplete = make_search_plan(empty_areas=("income",))
    fake_model.answers.extend([incomplete, incomplete])

    with pytest.raises(AIError, match="income has no searches"):
        await research_sources(REQUEST)

    assert len(fake_model.questions) == 1 + settings.research_retries
    assert fake_search.searches == []


async def test_runs_each_areas_searches_up_to_the_limit(
    fake_model: FakeModelClient, fake_search: FakeWebSearch
) -> None:
    queries = [f"SAMA KYC identity {number}" for number in range(settings.searches_per_area + 1)]
    plan = SearchPlan(
        intent=INTENT,
        asked_checks=[],
        official_sites=OFFICIAL_SITES,
        areas=[make_planned_area("identity", queries=queries)],
    )
    fake_model.answers.extend([plan, ONLY_IDENTITY_PICKED])

    await research_sources(REQUEST)

    searched = [search.query for search in fake_search.searches]
    assert searched == queries[: settings.searches_per_area]


@pytest.mark.parametrize(
    ("sites", "gap"),
    [
        pytest.param([], "it names no official sites", id="no-sites"),
        pytest.param(["https://sama.gov.sa/en"], "https://sama.gov.sa/en is not", id="not-bare"),
    ],
)
async def test_asks_again_naming_what_is_wrong_with_the_official_sites(
    fake_model: FakeModelClient, sites: list[str], gap: str
) -> None:
    wrong_sites = make_search_plan().model_copy(update={"official_sites": sites})
    fake_model.answers.extend([wrong_sites, make_search_plan(), make_picks()])

    await research_sources(REQUEST)

    assert f"Your last plan was incomplete: {gap}" in fake_model.questions[1].content


async def test_searches_only_the_official_sites_the_plan_names(
    fake_model: FakeModelClient, fake_search: FakeWebSearch
) -> None:
    fake_model.answers.extend([make_search_plan(), make_picks()])

    await research_sources(REQUEST)

    assert fake_search.searches == [
        Search(query="SAMA KYC customer identification", sites=OFFICIAL_SITES),
        Search(query="SAMA KYC national address", sites=OFFICIAL_SITES),
    ]


async def test_searches_the_whole_web_for_an_area_the_sites_have_nothing_on(
    fake_model: FakeModelClient, fake_search: FakeWebSearch
) -> None:
    fake_search.unfound_on_sites.append("SAMA KYC national address")
    fake_search.web_pages.append(ADDRESS_PAGE)
    fake_model.answers.extend([make_search_plan(), make_picks()])

    research = await research_sources(REQUEST)

    whole_web = [search.query for search in fake_search.searches if not search.sites]
    assert whole_web == ["SAMA KYC national address"]
    assert research.areas[1].sources[0].url == ADDRESS_PAGE.url


async def test_fails_when_the_searches_find_no_page(
    fake_model: FakeModelClient, fake_search: FakeWebSearch
) -> None:
    fake_search.pages.clear()
    fake_model.answers.append(make_search_plan())

    with pytest.raises(SearchError):
        await research_sources(REQUEST)

    assert len(fake_model.questions) == 1


async def test_gives_the_model_each_page_once_between_markers(
    fake_model: FakeModelClient, fake_search: FakeWebSearch
) -> None:
    fake_search.pages.append(IDENTITY_PAGE)
    fake_model.answers.extend([make_search_plan(), make_picks()])

    await research_sources(REQUEST)

    pick_question = fake_model.questions[1].content
    results = pick_question.split("<results>")[1].split("</results>")[0]
    assert results.count(IDENTITY_PAGE.url) == 1
    assert ADDRESS_PAGE.url in results


async def test_drops_a_pick_for_an_area_the_plan_does_not_have(fake_model: FakeModelClient) -> None:
    other_area = make_pick("sanctions_screening", url=IDENTITY_PAGE.url)
    picks = SourcePicks(picks=[*make_picks().picks, other_area])
    fake_model.answers.extend([make_search_plan(), picks])

    research = await research_sources(REQUEST)

    assert [area.area for area in research.areas] == ["identity", "address"]


@pytest.mark.parametrize(
    ("url", "quote"),
    [
        pytest.param(MADE_UP_URL, PAGE_QUOTES[ADDRESS_PAGE.url], id="page-not-found"),
        pytest.param(ADDRESS_PAGE.url, "must record the customer's home address", id="not-on-page"),
        pytest.param(ADDRESS_PAGE.url, "national address", id="too-few-words"),
        pytest.param(ADDRESS_PAGE.url, "anks must record the customer's", id="part-of-a-word"),
    ],
)
async def test_drops_a_pick_the_searches_do_not_prove(
    fake_model: FakeModelClient, url: str, quote: str
) -> None:
    unproven = make_pick("address", url=url, quote=quote)
    picks = SourcePicks(picks=[*make_picks().picks, unproven])
    fake_model.answers.extend([make_search_plan(), picks])

    research = await research_sources(REQUEST)

    assert research.areas[1].sources == [make_source("address", ADDRESS_PAGE)]


async def test_keeps_a_quote_written_with_other_case_and_punctuation(
    fake_model: FakeModelClient,
) -> None:
    restyled = make_pick("address", url=ADDRESS_PAGE.url, quote=RESTYLED_QUOTE)
    picks = SourcePicks(picks=[make_pick("identity", url=IDENTITY_PAGE.url), restyled])
    fake_model.answers.extend([make_search_plan(), picks])

    research = await research_sources(REQUEST)

    assert research.areas[1].sources[0].quote == RESTYLED_QUOTE


async def test_asks_again_naming_the_areas_left_with_no_page_after_searching_the_whole_web(
    fake_model: FakeModelClient, fake_search: FakeWebSearch
) -> None:
    fake_search.web_pages.append(WEB_ADDRESS_PAGE)
    identity = make_pick("identity", url=IDENTITY_PAGE.url)
    incomplete = SourcePicks(picks=[identity, make_pick("address", url=MADE_UP_URL)])
    complete = SourcePicks(picks=[identity, make_pick("address", url=WEB_ADDRESS_PAGE.url)])
    fake_model.answers.extend([make_search_plan(), incomplete, complete])

    research = await research_sources(REQUEST)

    retry = fake_model.questions[2].content
    whole_web = [search.query for search in fake_search.searches if not search.sites]
    assert "Your last picks were incomplete: address has no page." in retry
    assert whole_web == ["SAMA KYC national address"]
    assert research.areas[1].sources == [make_source("address", WEB_ADDRESS_PAGE)]


async def test_keeps_an_area_empty_when_it_still_has_no_page_after_the_retry(
    fake_model: FakeModelClient, fake_search: FakeWebSearch
) -> None:
    fake_model.answers.extend([make_search_plan(), ONLY_IDENTITY_PICKED, ONLY_IDENTITY_PICKED])

    research = await research_sources(REQUEST)

    pages_per_area = {area.area: len(area.sources) for area in research.areas}
    whole_web = [search.query for search in fake_search.searches if not search.sites]
    assert pages_per_area == {"identity": 1, "address": 0}
    assert len(fake_model.questions) == 1 + 1 + settings.research_retries
    assert whole_web == ["SAMA KYC national address"] * settings.research_retries


async def test_logs_which_areas_have_no_page_after_the_retry(fake_model: FakeModelClient) -> None:
    fake_model.answers.extend([make_search_plan(), ONLY_IDENTITY_PICKED, ONLY_IDENTITY_PICKED])

    with capture_logs() as logs:
        await research_sources(REQUEST)

    warnings = [entry for entry in logs if entry["event"] == "research.areas_without_page"]
    assert warnings == [
        {"event": "research.areas_without_page", "areas": ["address"], "log_level": "warning"}
    ]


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
