"""Tests for step 6, Draft config: a rule for each requirement a check can test on a document."""

from typing import get_args

from casefile.builder.draft_rules.main import NO_RULE_REASON, PROMPT, draft_rules
from casefile.builder.draft_rules.schema import SkippedRequirement
from casefile.config import settings
from casefile.pipeline import Requirement, Research, ResearchArea, UncheckedRequirement
from casefile.rules.registry import Operator
from tests.factories import (
    ADDRESS_PAGE,
    IDENTITY_RULE,
    PASSPORT,
    make_draft,
    make_drafted_rule,
    make_requirement,
    make_research,
    make_rule,
)
from tests.fakes.model_client import FakeModelClient

ADDRESS_REQUIREMENT = Requirement(
    description="Collect a utility bill issued in the last three months.",
    quote="a utility bill issued within the last three months",
    url=ADDRESS_PAGE.url,
)


async def test_draft_rules_keeps_a_rule_that_fits_with_its_requirement_as_its_source(
    fake_model: FakeModelClient,
) -> None:
    fake_model.answers.append(make_draft(make_drafted_rule("required_document")))

    rule_set = await draft_rules(make_research_with_requirements())

    assert rule_set.rules == [make_rule("required_document")]


async def test_draft_rules_sends_every_numbered_requirement_with_its_quote_to_the_mid_model(
    fake_model: FakeModelClient,
) -> None:
    fake_model.answers.append(make_draft(make_drafted_rule()))

    await draft_rules(make_research_with_requirements())

    question = fake_model.questions[0]
    assert question.model == settings.model_mid
    assert "R1 [identity]" in question.content
    assert "R2 [address]" in question.content
    assert IDENTITY_RULE in question.content


async def test_draft_rules_asks_again_telling_the_model_why_a_rule_does_not_fit(
    fake_model: FakeModelClient,
) -> None:
    on_a_name = make_drafted_rule("not_expired").model_copy(update={"fact": "full_name"})
    fake_model.answers.extend([make_draft(on_a_name), make_draft(make_drafted_rule("not_expired"))])

    rule_set = await draft_rules(make_research_with_requirements())

    assert len(fake_model.questions) == 1 + settings.draft_retries
    assert "needs a date fact, and passport.full_name is text" in fake_model.questions[1].content
    assert rule_set.rules == [make_rule("not_expired")]


async def test_draft_rules_leaves_out_a_rule_still_wrong_after_its_retry(
    fake_model: FakeModelClient,
) -> None:
    on_a_name = make_drafted_rule("not_expired").model_copy(update={"fact": "full_name"})
    fake_model.answers.extend([make_draft(on_a_name), make_draft(on_a_name)])

    rule_set = await draft_rules(make_research_with_requirements())

    assert rule_set.rules == []
    assert rule_set.unchecked[0].reason == NO_RULE_REASON


async def test_draft_rules_rejects_a_rule_for_a_requirement_not_listed(
    fake_model: FakeModelClient,
) -> None:
    made_up = make_drafted_rule(requirement="R9")
    fake_model.answers.extend([make_draft(made_up), make_draft(made_up)])

    rule_set = await draft_rules(make_research_with_requirements())

    assert rule_set.rules == []
    assert "R9 is not a listed requirement" in fake_model.questions[1].content


async def test_draft_rules_keeps_only_the_first_of_two_rules_with_one_id(
    fake_model: FakeModelClient,
) -> None:
    first = make_drafted_rule("required_document")
    second = make_drafted_rule("max_age", requirement="R2").model_copy(
        update={"rule_id": first.rule_id}
    )
    fake_model.answers.extend([make_draft(first, second), make_draft(first, second)])

    rule_set = await draft_rules(make_research_with_requirements())

    assert rule_set.rules == [make_rule("required_document")]


async def test_draft_rules_rejects_a_rule_id_that_is_not_snake_case(
    fake_model: FakeModelClient,
) -> None:
    badly_named = make_drafted_rule().model_copy(update={"rule_id": "Passport check"})
    fake_model.answers.extend([make_draft(badly_named), make_draft(badly_named)])

    rule_set = await draft_rules(make_research_with_requirements())

    assert rule_set.rules == []
    assert "rule_id Passport check is not snake_case" in fake_model.questions[1].content


async def test_draft_rules_lists_a_skipped_requirement_as_unchecked_with_the_models_reason(
    fake_model: FakeModelClient,
) -> None:
    skipped = SkippedRequirement(requirement="R2", reason="No check reads a bill's date here.")
    fake_model.answers.append(make_draft(make_drafted_rule(), skipped=(skipped,)))

    rule_set = await draft_rules(make_research_with_requirements())

    expected = UncheckedRequirement(
        area="address",
        requirement=ADDRESS_REQUIREMENT,
        reason="No check reads a bill's date here.",
    )
    assert rule_set.unchecked == [expected]


async def test_draft_rules_lists_a_requirement_the_model_left_out_with_codes_reason(
    fake_model: FakeModelClient,
) -> None:
    fake_model.answers.append(make_draft(make_drafted_rule()))

    rule_set = await draft_rules(make_research_with_requirements())

    assert [unchecked.area for unchecked in rule_set.unchecked] == ["address"]
    assert rule_set.unchecked[0].reason == NO_RULE_REASON


async def test_draft_rules_keeps_only_the_documents_a_kept_rule_reads(
    fake_model: FakeModelClient,
) -> None:
    fake_model.answers.append(make_draft(make_drafted_rule("not_expired")))

    rule_set = await draft_rules(make_research_with_requirements())

    assert rule_set.documents == [PASSPORT]


async def test_draft_rules_says_which_customers_upload_a_document(
    fake_model: FakeModelClient,
) -> None:
    for_citizens = PASSPORT.model_copy(update={"only_for": "Saudi citizens"})
    draft = make_draft(make_drafted_rule("not_expired"))
    fake_model.answers.append(draft.model_copy(update={"documents": [for_citizens]}))

    rule_set = await draft_rules(make_research_with_requirements())

    assert rule_set.documents == [for_citizens]


async def test_draft_rules_keeps_one_rule_when_two_requirements_need_the_same_check(
    fake_model: FakeModelClient,
) -> None:
    first = make_drafted_rule("present")
    repeat = make_drafted_rule("present", requirement="R2").model_copy(
        update={"rule_id": "name_again"}
    )
    fake_model.answers.append(make_draft(first, repeat))

    rule_set = await draft_rules(make_research_with_requirements())

    assert rule_set.rules == [make_rule("present")]
    assert rule_set.unchecked == []


async def test_draft_rules_asks_nothing_when_no_requirement_is_listed(
    fake_model: FakeModelClient,
) -> None:
    rule_set = await draft_rules(make_research())

    assert fake_model.questions == []
    assert rule_set.rules == []
    assert rule_set.unchecked == []


def test_draft_rules_prompt_explains_every_check_a_rule_can_use() -> None:
    every_check: tuple[Operator, ...] = get_args(Operator)

    unexplained = [check for check in every_check if f"- {check}:" not in PROMPT.instructions]

    assert unexplained == []


def make_research_with_requirements() -> Research:
    """make_research() with its identity requirement, R1, and an address area with one more, R2."""
    research = make_research()
    identity = research.areas[0].model_copy(update={"requirements": [make_requirement()]})
    address = ResearchArea(
        area="address",
        reason="Saudi rules require a national address.",
        sources=[],
        requirements=[ADDRESS_REQUIREMENT],
    )
    return research.model_copy(update={"areas": [identity, address]})
