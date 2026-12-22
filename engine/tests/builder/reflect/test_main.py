"""Tests for step 5, Reflect: it fixes step 4's own mistakes, and asks the admin the rest."""

import pytest

from casefile.builder.reflect.main import GAP_DETAIL, GAP_NOTE, reflect
from casefile.builder.reflect.schema import FlagKind
from casefile.config import settings
from casefile.errors import AIError
from casefile.pipeline import Requirement, Research, ResearchArea, ReviewNote
from tests.factories import INTENT, make_flag, make_flags
from tests.fakes.model_client import FakeModelClient

IDENTITY = Requirement(
    description="Verify the customer's identity with an Emirates ID or a passport.",
    quote="identify and verify the identity of their customers by using Emirates ID",
    url="https://rulebook.example.test/identity",
)

# A requirement about the firm's own paperwork, not something to check on the customer.
RECEIPT = Requirement(
    description="The transaction receipt must show the customer's address.",
    quote="The transaction receipt shall include the address of the customer",
    url="https://rulebook.example.test/receipts",
)

# Two source-of-funds requirements, from two pages, that disagree about the amount.
HIGH_AMOUNT = Requirement(
    description="Collect evidence of source of funds for cash transfers of AED 75,000 or more.",
    quote="Evidence for the source of funds must be collected above AED 75,000",
    url="https://rulebook.example.test/enhanced-due-diligence",
)
LOW_AMOUNT = Requirement(
    description="Collect evidence of source of funds for transfers of AED 55,000 or more.",
    quote="Evidence for the source of funds must be collected above AED 55,000",
    url="https://rulebook.example.test/transfers",
)

# Plain words that say only what IDENTITY's quote says: its quote names no passport.
IDENTITY_AS_QUOTED = "Verify the customer's identity using their Emirates ID."

AMOUNTS_CONFLICT = make_flag("conflict", ["R1", "R2"])


async def test_reflect_notes_a_gap_on_an_area_with_no_requirement(
    fake_model: FakeModelClient,
) -> None:
    fake_model.answers.append(make_flags())
    research = make_research_with(identity=[IDENTITY], source_of_funds=[])

    reflected = await reflect(research)

    gap = ReviewNote(kind="gap", note=GAP_NOTE, detail=GAP_DETAIL, requirements=[])
    assert notes_of(reflected, "source_of_funds") == [gap]
    assert notes_of(reflected, "identity") == []


async def test_reflect_asks_the_model_nothing_when_no_area_has_a_requirement(
    fake_model: FakeModelClient,
) -> None:
    research = make_research_with(identity=[])

    reflected = await reflect(research)

    assert fake_model.questions == []
    assert notes_of(reflected, "identity")[0].kind == "gap"


async def test_reflect_sends_every_requirement_numbered_between_markers_to_the_large_model(
    fake_model: FakeModelClient,
) -> None:
    fake_model.answers.append(make_flags())
    research = make_research_with(identity=[IDENTITY], source_of_funds=[HIGH_AMOUNT])

    await reflect(research)

    question = fake_model.questions[0]
    assert question.model == settings.model_large
    assert (
        "<areas>\nidentity: The rules require identity checks. (1 requirements)" in question.content
    )
    assert f"<requirements>\nR1 [identity] {IDENTITY.description}" in question.content
    assert f"R2 [source_of_funds] {HIGH_AMOUNT.description}" in question.content
    assert f'   Quote: "{HIGH_AMOUNT.quote}"\n   Page: {HIGH_AMOUNT.url}' in question.content
    assert question.content.endswith("</requirements>")


async def test_reflect_asks_the_admin_about_a_conflict_with_both_requirements(
    fake_model: FakeModelClient,
) -> None:
    fake_model.answers.append(make_flags(AMOUNTS_CONFLICT))
    research = make_research_with(source_of_funds=[HIGH_AMOUNT, LOW_AMOUNT])

    reflected = await reflect(research)

    conflict = ReviewNote(
        kind="conflict",
        note=AMOUNTS_CONFLICT.note,
        detail=AMOUNTS_CONFLICT.detail,
        requirements=[HIGH_AMOUNT, LOW_AMOUNT],
    )
    assert notes_of(reflected, "source_of_funds") == [conflict]


@pytest.mark.parametrize(
    "kind",
    [
        pytest.param("unclear", id="unclear"),
        pytest.param("out_of_date", id="out of date"),
        pytest.param("not_what_the_page_says", id="wording with no rewrite to fix it"),
    ],
)
async def test_reflect_asks_the_admin_about_a_problem_code_cannot_fix(
    fake_model: FakeModelClient, kind: FlagKind
) -> None:
    flag = make_flag(kind, ["R1"])
    fake_model.answers.append(make_flags(flag))
    research = make_research_with(identity=[IDENTITY, RECEIPT])

    reflected = await reflect(research)

    note = ReviewNote(kind=kind, note=flag.note, detail=flag.detail, requirements=[IDENTITY])
    assert notes_of(reflected, "identity") == [note]
    assert reflected.areas[0].requirements == [IDENTITY, RECEIPT]


@pytest.mark.parametrize(
    "kind",
    [
        pytest.param("not_a_customer_check", id="not a check on the customer"),
        pytest.param("not_for_this_request", id="not for this request"),
    ],
)
async def test_reflect_removes_a_requirement_step_4_should_have_left_out(
    fake_model: FakeModelClient, kind: FlagKind
) -> None:
    fake_model.answers.append(make_flags(make_flag(kind, ["R2"])))
    research = make_research_with(identity=[IDENTITY, RECEIPT])

    reflected = await reflect(research)

    assert reflected.areas[0].requirements == [IDENTITY]
    assert notes_of(reflected, "identity") == []


async def test_reflect_keeps_only_the_first_of_a_duplicate(fake_model: FakeModelClient) -> None:
    fake_model.answers.append(make_flags(make_flag("duplicate", ["R2", "R1"])))
    research = make_research_with(source_of_funds=[HIGH_AMOUNT, LOW_AMOUNT])

    reflected = await reflect(research)

    assert reflected.areas[0].requirements == [HIGH_AMOUNT]


async def test_reflect_rewords_plain_words_to_say_only_what_their_quote_says(
    fake_model: FakeModelClient,
) -> None:
    flag = make_flag("not_what_the_page_says", ["R1"], fixed_description=IDENTITY_AS_QUOTED)
    fake_model.answers.append(make_flags(flag))
    research = make_research_with(identity=[IDENTITY])

    reflected = await reflect(research)

    reworded = IDENTITY.model_copy(update={"description": IDENTITY_AS_QUOTED})
    assert reflected.areas[0].requirements == [reworded]


async def test_reflect_records_each_fix_with_the_requirements_as_they_were(
    fake_model: FakeModelClient,
) -> None:
    flag = make_flag("not_a_customer_check", ["R2"])
    fake_model.answers.append(make_flags(flag))
    research = make_research_with(identity=[IDENTITY, RECEIPT])

    reflected = await reflect(research)

    fix = ReviewNote(
        kind="not_a_customer_check",
        note=flag.note,
        detail=flag.detail,
        is_fixed=True,
        requirements=[RECEIPT],
    )
    assert reflected.notes == [fix]


async def test_reflect_drops_a_question_left_about_a_removed_requirement(
    fake_model: FakeModelClient,
) -> None:
    unclear = make_flag("unclear", ["R2"])
    fake_model.answers.append(make_flags(make_flag("not_a_customer_check", ["R2"]), unclear))
    research = make_research_with(identity=[IDENTITY, RECEIPT])

    reflected = await reflect(research)

    assert notes_of(reflected, "identity") == []


async def test_reflect_asks_about_a_requirement_as_its_fix_left_it(
    fake_model: FakeModelClient,
) -> None:
    rewrite = make_flag("not_what_the_page_says", ["R1"], fixed_description=IDENTITY_AS_QUOTED)
    fake_model.answers.append(make_flags(rewrite, make_flag("unclear", ["R1"])))
    research = make_research_with(identity=[IDENTITY])

    reflected = await reflect(research)

    reworded = IDENTITY.model_copy(update={"description": IDENTITY_AS_QUOTED})
    assert notes_of(reflected, "identity")[0].requirements == [reworded]


async def test_reflect_notes_a_gap_on_an_area_its_fixes_emptied(
    fake_model: FakeModelClient,
) -> None:
    fake_model.answers.append(make_flags(make_flag("not_a_customer_check", ["R1"])))
    research = make_research_with(receipts=[RECEIPT])

    reflected = await reflect(research)

    assert [note.kind for note in notes_of(reflected, "receipts")] == ["gap"]


async def test_reflect_puts_a_missing_note_on_the_area_it_names(
    fake_model: FakeModelClient,
) -> None:
    flag = make_flag("missing", [], area="source_of_funds")
    fake_model.answers.append(make_flags(flag))
    research = make_research_with(identity=[IDENTITY], source_of_funds=[HIGH_AMOUNT])

    reflected = await reflect(research)

    note = ReviewNote(kind="missing", note=flag.note, detail=flag.detail, requirements=[])
    assert notes_of(reflected, "source_of_funds") == [note]
    assert reflected.notes == []


@pytest.mark.parametrize(
    "area",
    [
        pytest.param(None, id="no area"),
        pytest.param("sanctions_screening", id="an area research didn't pick"),
    ],
)
async def test_reflect_puts_a_missing_note_with_no_listed_area_on_the_whole_research(
    fake_model: FakeModelClient, area: str | None
) -> None:
    flag = make_flag("missing", [], area=area)
    fake_model.answers.append(make_flags(flag))
    research = make_research_with(identity=[IDENTITY])

    reflected = await reflect(research)

    note = ReviewNote(kind="missing", note=flag.note, detail=flag.detail, requirements=[])
    assert reflected.notes == [note]
    assert notes_of(reflected, "identity") == []


async def test_reflect_drops_a_missing_note_about_an_area_with_no_requirement(
    fake_model: FakeModelClient,
) -> None:
    fake_model.answers.append(make_flags(make_flag("missing", [], area="source_of_funds")))
    research = make_research_with(identity=[IDENTITY], source_of_funds=[])

    reflected = await reflect(research)

    # The gap note already says this area has no requirement.
    assert [note.kind for note in notes_of(reflected, "source_of_funds")] == ["gap"]


async def test_reflect_puts_a_question_about_two_areas_on_the_first_one_only(
    fake_model: FakeModelClient,
) -> None:
    fake_model.answers.append(make_flags(AMOUNTS_CONFLICT))
    research = make_research_with(source_of_funds=[HIGH_AMOUNT], transfers=[LOW_AMOUNT])

    reflected = await reflect(research)

    assert notes_of(reflected, "source_of_funds")[0].requirements == [HIGH_AMOUNT, LOW_AMOUNT]
    assert notes_of(reflected, "transfers") == []


@pytest.mark.parametrize(
    ("kind", "numbers"),
    [
        pytest.param("conflict", ["R1", "R9"], id="a number no requirement has"),
        pytest.param("conflict", ["R1"], id="a conflict with one requirement"),
        pytest.param("conflict", ["R1", "R1"], id="a conflict naming one requirement twice"),
        pytest.param("duplicate", ["R2"], id="a duplicate with one requirement"),
        pytest.param("not_a_customer_check", [], id="a flag naming no requirement"),
        pytest.param("missing", ["R1"], id="a missing note naming a requirement"),
    ],
)
async def test_reflect_drops_a_flag_that_does_not_point_at_real_requirements(
    fake_model: FakeModelClient, kind: FlagKind, numbers: list[str]
) -> None:
    fake_model.answers.append(make_flags(make_flag(kind, numbers)))
    research = make_research_with(source_of_funds=[HIGH_AMOUNT, LOW_AMOUNT])

    reflected = await reflect(research)

    assert notes_of(reflected, "source_of_funds") == []
    assert reflected.areas[0].requirements == [HIGH_AMOUNT, LOW_AMOUNT]


async def test_reflect_replaces_the_notes_of_an_earlier_check(fake_model: FakeModelClient) -> None:
    fake_model.answers.append(make_flags())
    earlier = ReviewNote(kind="unclear", note="An earlier note.", requirements=[])
    research = make_research_with(identity=[IDENTITY])
    area = research.areas[0].model_copy(update={"notes": [earlier]})
    noted = research.model_copy(update={"areas": [area], "notes": [earlier]})

    reflected = await reflect(noted)

    assert notes_of(reflected, "identity") == []
    assert reflected.notes == []


async def test_reflect_raises_ai_error_when_the_model_fails(fake_model: FakeModelClient) -> None:
    fake_model.error = AIError("deepseek: returned no answer in 2 attempts")

    with pytest.raises(AIError):
        await reflect(make_research_with(identity=[IDENTITY]))


def make_research_with(**requirements_by_area: list[Requirement]) -> Research:
    """Research with one area for each name given, holding those requirements, in that order."""
    areas: list[ResearchArea] = []

    for name, requirements in requirements_by_area.items():
        reason = f"The rules require {name} checks."
        area = ResearchArea(area=name, reason=reason, sources=[], requirements=requirements)
        areas.append(area)

    return Research(intent=INTENT, areas=areas)


def notes_of(research: Research, area_name: str) -> list[ReviewNote]:
    """The notes on the area with this name."""
    for area in research.areas:
        if area.area == area_name:
            return area.notes

    message = f"no area named {area_name}"
    raise AssertionError(message)
