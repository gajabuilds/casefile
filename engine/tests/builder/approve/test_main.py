"""Tests for the admin's edits to the drafted rules, and what approving needs."""

import pytest

from casefile.api.routes.builder.update_rules.models import (
    EditedDocument,
    EditedRule,
    UpdateRulesRequest,
)
from casefile.builder.approve.main import (
    REMOVED_REASON,
    apply_rule_edits,
    ensure_ready_to_approve,
)
from casefile.errors import InputError
from casefile.pipeline import RuleSet
from casefile.rules.rule import Rule
from tests.factories import DOCUMENTS, make_requirement, make_rule

# The rule that a utility bill is at most 90 days old, and the one that a passport is uploaded.
BILL_IS_RECENT = make_rule("max_age")
PASSPORT_UPLOADED = make_rule("required_document")

# The numbers the admin changes a rule to.
NEW_DAYS = 60
NEW_PERCENT = 10


def make_drafted(*rules: Rule) -> RuleSet:
    """A drafted rule set with these rules, and every document the factories know."""
    return RuleSet(documents=DOCUMENTS, rules=list(rules), unchecked=[])


def make_edits(
    *rules: EditedRule, documents: list[EditedDocument] | None = None
) -> UpdateRulesRequest:
    """The admin's edits: the rules they keep, and who uploads which document."""
    return UpdateRulesRequest(rules=list(rules), documents=documents or [])


def keep(rule: Rule) -> EditedRule:
    """The edit that keeps a rule as it was drafted."""
    return EditedRule(
        rule_id=rule.rule_id,
        max_age_days=rule.max_age_days,
        tolerance_percent=rule.tolerance_percent,
    )


def with_another_source(rule: Rule) -> Rule:
    """The rule, drafted from another requirement than make_rule() gives every rule."""
    source = rule.source.model_copy(update={"requirement": "Check where the customer lives."})
    return rule.model_copy(update={"source": source})


def test_keeps_a_rule_as_drafted_when_the_admin_changes_nothing() -> None:
    drafted = make_drafted(BILL_IS_RECENT)

    edited = apply_rule_edits(drafted, make_edits(keep(BILL_IS_RECENT)))

    assert edited.rules == [BILL_IS_RECENT]
    assert edited.unchecked == []


def test_removes_a_rule_and_the_document_only_it_read() -> None:
    drafted = make_drafted(PASSPORT_UPLOADED, BILL_IS_RECENT)

    edited = apply_rule_edits(drafted, make_edits(keep(PASSPORT_UPLOADED)))

    assert edited.rules == [PASSPORT_UPLOADED]
    assert [document.name for document in edited.documents] == ["passport"]


def test_leaves_a_removed_rules_requirement_to_check_by_hand() -> None:
    drafted = make_drafted(PASSPORT_UPLOADED, with_another_source(BILL_IS_RECENT))

    edited = apply_rule_edits(drafted, make_edits(keep(PASSPORT_UPLOADED)))

    [unchecked] = edited.unchecked
    assert unchecked.requirement.description == "Check where the customer lives."
    assert unchecked.requirement.quote == make_requirement().quote
    assert unchecked.reason == REMOVED_REASON


def test_does_not_leave_a_requirement_unchecked_while_another_rule_checks_it() -> None:
    drafted = make_drafted(PASSPORT_UPLOADED, BILL_IS_RECENT)

    edited = apply_rule_edits(drafted, make_edits(keep(PASSPORT_UPLOADED)))

    assert edited.unchecked == []


def test_lists_a_requirement_once_when_all_its_rules_are_removed() -> None:
    other = with_another_source(BILL_IS_RECENT)
    drafted = make_drafted(other, PASSPORT_UPLOADED, make_rule("not_expired"))

    edited = apply_rule_edits(drafted, make_edits(keep(other)))

    assert [left.requirement for left in edited.unchecked] == [make_requirement()]


def test_changes_a_rules_days_and_the_words_that_say_them() -> None:
    drafted = make_drafted(BILL_IS_RECENT)
    edits = make_edits(EditedRule(rule_id=BILL_IS_RECENT.rule_id, max_age_days=NEW_DAYS))

    edited = apply_rule_edits(drafted, edits)

    [rule] = edited.rules
    assert rule.max_age_days == NEW_DAYS
    assert rule.description == "Utility bill is at most 60 days old"
    assert rule.source == BILL_IS_RECENT.source


def test_changes_a_rules_percent_and_the_words_that_say_it() -> None:
    salary_matches = make_rule("within_tolerance")
    edits = make_edits(EditedRule(rule_id=salary_matches.rule_id, tolerance_percent=NEW_PERCENT))

    edited = apply_rule_edits(make_drafted(salary_matches), edits)

    [rule] = edited.rules
    assert rule.tolerance_percent == NEW_PERCENT
    assert rule.description == "Payslip monthly salary is within 10% of the bank statement"


@pytest.mark.parametrize(
    "edit",
    [
        pytest.param(EditedRule(rule_id="max_age_check", max_age_days=0), id="zero days"),
        pytest.param(EditedRule(rule_id="max_age_check"), id="no days"),
        pytest.param(
            EditedRule(rule_id="max_age_check", max_age_days=60, tolerance_percent=5),
            id="a percent on a check of days",
        ),
    ],
)
def test_rejects_a_number_that_does_not_fit_its_check(edit: EditedRule) -> None:
    with pytest.raises(InputError, match="max_age_check"):
        apply_rule_edits(make_drafted(BILL_IS_RECENT), make_edits(edit))


def test_says_which_customers_upload_a_document() -> None:
    documents = [EditedDocument(name="passport", only_for="Foreign residents")]
    edits = make_edits(keep(PASSPORT_UPLOADED), documents=documents)

    edited = apply_rule_edits(make_drafted(PASSPORT_UPLOADED), edits)

    assert edited.documents[0].only_for == "Foreign residents"


def test_keeps_a_documents_customers_when_the_edits_leave_it_out() -> None:
    passport = DOCUMENTS[0].model_copy(update={"only_for": "Foreign residents"})
    drafted = RuleSet(documents=[passport], rules=[PASSPORT_UPLOADED], unchecked=[])

    edited = apply_rule_edits(drafted, make_edits(keep(PASSPORT_UPLOADED)))

    assert edited.documents == [passport]


def test_rejects_a_rule_the_draft_does_not_have() -> None:
    edits = make_edits(EditedRule(rule_id="sanctions_check"))

    with pytest.raises(InputError, match="no rule called sanctions_check"):
        apply_rule_edits(make_drafted(PASSPORT_UPLOADED), edits)


def test_rejects_a_document_the_draft_does_not_have() -> None:
    edits = make_edits(keep(PASSPORT_UPLOADED), documents=[EditedDocument(name="visa")])

    with pytest.raises(InputError, match="no document called visa"):
        apply_rule_edits(make_drafted(PASSPORT_UPLOADED), edits)


def test_rejects_a_rule_listed_twice() -> None:
    edits = make_edits(keep(PASSPORT_UPLOADED), keep(PASSPORT_UPLOADED))

    with pytest.raises(InputError, match="listed twice"):
        apply_rule_edits(make_drafted(PASSPORT_UPLOADED), edits)


def test_approving_needs_a_rule() -> None:
    ensure_ready_to_approve(make_drafted(PASSPORT_UPLOADED))

    with pytest.raises(InputError, match="no rule"):
        ensure_ready_to_approve(make_drafted())
