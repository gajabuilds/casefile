"""Tests for what a person reads for a finding."""

import pytest

from casefile.case import FindingStatus
from casefile.checker.check_rules.message import describe_finding
from casefile.rules.registry import Operator
from tests.factories import make_rule


@pytest.mark.parametrize(
    ("operator", "value", "message"),
    [
        ("required_document", None, "The passport wasn't uploaded."),
        ("not_expired", "2025-11-30", "The passport expired on 30 Nov 2025."),
        (
            "max_age",
            "2026-01-05",
            "The utility bill is dated 5 Jan 2026, and it must be from the last 90 days.",
        ),
        (
            "matches_across",
            "Ahmed Hassan",
            "The full name on the passport doesn't match the full name on the utility bill.",
        ),
        (
            "within_tolerance",
            "20000",
            "The monthly salary on the payslip is more than 5% away from the salary credit on the "
            "bank statement.",
        ),
        ("present", None, "We couldn't find the full name on the passport."),
    ],
)
def test_says_what_is_wrong_the_same_way_to_the_customer_and_the_admin(
    operator: Operator, value: str | None, message: str
) -> None:
    rule = make_rule(operator)

    assert describe_finding(rule, "fix", value) == message
    assert describe_finding(rule, "fail", value) == message


@pytest.mark.parametrize(
    ("operator", "value", "message"),
    [
        ("required_document", None, "The passport was uploaded."),
        ("not_expired", "2027-11-30", "The passport is valid until 30 Nov 2027."),
        (
            "max_age",
            "2026-12-01",
            "The utility bill is dated 1 Dec 2026, so it is recent enough.",
        ),
        (
            "matches_across",
            "Ahmed Hassan",
            "The full name on the passport matches the full name on the utility bill.",
        ),
        (
            "within_tolerance",
            "14000",
            "The monthly salary on the payslip is within 5% of the salary credit on the bank "
            "statement.",
        ),
        ("present", "Ahmed Hassan", "We found the full name on the passport."),
    ],
)
def test_says_what_a_check_that_passed_saw(
    operator: Operator, value: str | None, message: str
) -> None:
    assert describe_finding(make_rule(operator), "pass", value) == message


@pytest.mark.parametrize(
    ("value", "message"),
    [
        pytest.param(None, "We couldn't find the full name on the passport.", id="first"),
        pytest.param("Ahmed", "We couldn't find the full name on the utility bill.", id="second"),
    ],
)
def test_says_which_fact_was_missing_when_nobody_can_tell(value: str | None, message: str) -> None:
    assert describe_finding(make_rule("matches_across"), "review", value) == message


@pytest.mark.parametrize("status", ["fix", "pass"])
def test_writes_id_in_capitals(status: FindingStatus) -> None:
    rule = make_rule("required_document").model_copy(update={"document": "national_id"})

    assert "The national ID" in describe_finding(rule, status, None)
