"""Tests for the rule schema: why a rule can't run on its documents, and which rules repeat."""

from typing import get_args

import pytest

from casefile.rules.registry import Operator
from casefile.rules.rule import DocumentType, problems_with, without_repeats
from tests.factories import DOCUMENTS, PASSPORT, make_rule

EVERY_OPERATOR: tuple[Operator, ...] = get_args(Operator)


@pytest.mark.parametrize("operator", EVERY_OPERATOR, ids=EVERY_OPERATOR)
def test_problems_with_finds_none_when_the_rule_fits_its_check(operator: Operator) -> None:
    rule = make_rule(operator)

    problems = problems_with(rule, DOCUMENTS)

    assert problems == []


# Each case: the check, what the rule changes from make_rule(check), and the problem it gives.
WRONG_RULES: list[tuple[Operator, dict[str, object], str]] = [
    ("required_document", {"document": "tax_return"}, "document tax_return is not listed"),
    ("required_document", {"fact": "full_name"}, "required_document reads no fact"),
    ("not_expired", {"fact": "issue_number"}, "issue_number isn't"),
    ("not_expired", {"fact": "full_name"}, "needs a date fact, and passport.full_name is text"),
    ("matches_across", {"compare_document": None}, "matches_across needs compare_document"),
    ("matches_across", {"compare_document": "passport"}, "compares two documents"),
    ("matches_across", {"compare_fact": "issue_date"}, "needs a text fact"),
    ("present", {"compare_document": "utility_bill"}, "present compares nothing"),
    ("max_age", {"max_age_days": None}, "max_age needs max_age_days"),
    ("not_expired", {"max_age_days": 90}, "not_expired takes no max_age_days"),
    ("max_age", {"max_age_days": 0}, "max_age_days is at least 1, and it is 0"),
    ("within_tolerance", {"tolerance_percent": 100.0}, "tolerance_percent is between 0 and 100"),
]

WRONG_RULE_IDS = [
    "unlisted document",
    "a fact on a check that reads the document",
    "unlisted fact",
    "fact of the wrong kind",
    "comparison with no second document",
    "comparison with the same document",
    "comparison of a name with a date",
    "comparison on a check that compares nothing",
    "max_age with no days",
    "days on a check that takes none",
    "max_age of zero days",
    "tolerance of a whole 100 percent",
]


@pytest.mark.parametrize(("operator", "changes", "problem"), WRONG_RULES, ids=WRONG_RULE_IDS)
def test_problems_with_says_why_when_the_rule_does_not_fit_its_check(
    operator: Operator, changes: dict[str, object], problem: str
) -> None:
    rule = make_rule(operator).model_copy(update=changes)

    problems = problems_with(rule, DOCUMENTS)

    assert len(problems) == 1
    assert problem in problems[0]


def test_problems_with_reads_a_document_listed_twice_as_first_listed() -> None:
    passport_without_expiry = DocumentType(name="passport", description="Your passport.", facts=[])
    documents = [PASSPORT, passport_without_expiry]

    problems = problems_with(make_rule("not_expired"), documents)

    assert problems == []


def test_without_repeats_keeps_the_first_of_two_rules_that_run_the_same_check() -> None:
    first = make_rule("max_age")
    repeat = first.model_copy(update={"rule_id": "bill_recent_again"})

    assert without_repeats([first, repeat]) == [first]


def test_without_repeats_keeps_rules_that_differ_in_their_fact_or_value() -> None:
    first = make_rule("max_age")
    stricter = first.model_copy(update={"rule_id": "bill_very_recent", "max_age_days": 30})
    other_fact = make_rule("present")

    assert without_repeats([first, stricter, other_fact]) == [first, stricter, other_fact]


def test_a_document_saved_before_only_for_existed_is_for_every_customer() -> None:
    saved = PASSPORT.model_dump(exclude={"only_for"})

    assert DocumentType.model_validate(saved).only_for is None
