"""Tests for step 3, Review sources: the rules that apply the admin's edits to research."""

import pytest

from casefile.api.routes.builder.update_sources.models import (
    ReviewedArea,
    UpdateSourcesRequest,
)
from casefile.builder.review.main import apply_review, ensure_ready_to_confirm
from casefile.errors import InputError
from tests.factories import IDENTITY_PAGE, make_research, make_research_with_an_empty_area

# A page the admin adds by its link, one research never found.
ADDED_URL = "https://www.sama.gov.sa/en/address-rules"


def make_review(
    areas: dict[str, list[str]], summary: str = "Onboard Saudi investors."
) -> UpdateSourcesRequest:
    """A review keeping these areas, each with these page links."""
    reviewed = [ReviewedArea(area=area, source_urls=urls) for area, urls in areas.items()]
    return UpdateSourcesRequest(summary=summary, areas=reviewed)


def test_keeps_a_page_research_found_with_its_own_title_reason_and_quote() -> None:
    research = make_research()

    reviewed = apply_review(research, make_review({"identity": [IDENTITY_PAGE.url]}))

    assert reviewed.areas[0].sources == research.areas[0].sources


def test_adds_a_new_link_as_the_admins_page_with_no_quote() -> None:
    research = make_research_with_an_empty_area()
    review = make_review({"identity": [IDENTITY_PAGE.url], "address": [ADDED_URL]})

    reviewed = apply_review(research, review)

    added = reviewed.areas[1].sources[0]
    assert (added.url, added.title, added.origin) == (ADDED_URL, ADDED_URL, "admin")
    assert (added.reason, added.quote) == (None, None)


def test_removes_the_areas_and_pages_the_admin_left_out() -> None:
    research = make_research_with_an_empty_area()

    reviewed = apply_review(research, make_review({"address": [ADDED_URL]}))

    assert [area.area for area in reviewed.areas] == ["address"]


def test_keeps_researchs_reason_for_each_area() -> None:
    research = make_research()

    reviewed = apply_review(research, make_review({"identity": []}))

    assert reviewed.areas[0].reason == research.areas[0].reason


def test_saves_the_admins_description_and_keeps_the_rest_of_the_intent() -> None:
    research = make_research()

    reviewed = apply_review(research, make_review({"identity": []}, summary="Saudi investors."))

    assert reviewed.intent.summary == "Saudi investors."
    assert reviewed.intent.country == research.intent.country


def test_rejects_an_area_research_did_not_find() -> None:
    review = make_review({"income": [ADDED_URL]})

    with pytest.raises(InputError, match="no area called income"):
        apply_review(make_research(), review)


@pytest.mark.parametrize(
    "link",
    [
        "http://www.sama.gov.sa/en/rules",
        "sama.gov.sa/en/rules",
        "https://",
        "https://www.sama.gov.sa/en/two words",
    ],
)
def test_rejects_an_added_link_that_is_not_an_https_web_address(link: str) -> None:
    review = make_review({"identity": [link]})

    with pytest.raises(InputError, match="isn't a web link"):
        apply_review(make_research(), review)


def test_rejects_the_same_page_twice_in_one_area() -> None:
    review = make_review({"identity": [IDENTITY_PAGE.url, IDENTITY_PAGE.url]})

    with pytest.raises(InputError, match="listed twice in identity"):
        apply_review(make_research(), review)


def test_rejects_the_same_area_twice() -> None:
    twice = [ReviewedArea(area="identity", source_urls=[])] * 2
    review = UpdateSourcesRequest(summary="Onboard Saudi investors.", areas=twice)

    with pytest.raises(InputError, match="identity is listed twice"):
        apply_review(make_research(), review)


def test_is_ready_to_confirm_when_every_area_has_a_page() -> None:
    ensure_ready_to_confirm(make_research())


def test_is_not_ready_to_confirm_while_an_area_has_no_page() -> None:
    with pytest.raises(InputError, match="address has no page"):
        ensure_ready_to_confirm(make_research_with_an_empty_area())
