"""Tests for the list of checks a rule can use."""

from typing import get_args

from casefile.rules.registry import OPERATORS, Operator


def test_operators_list_the_needs_of_every_check_a_rule_can_name() -> None:
    named_checks = set(get_args(Operator))

    listed_checks = set(OPERATORS)

    assert listed_checks == named_checks


def test_operators_give_a_value_only_to_the_checks_that_take_one() -> None:
    checks_with_a_value = {name for name, needs in OPERATORS.items() if needs.value is not None}

    assert checks_with_a_value == {"max_age", "within_tolerance"}
