"""Tests for the within_tolerance check."""

from decimal import Decimal

import pytest

from casefile.rules.within_tolerance import is_within_tolerance

SALARY_CREDIT = Decimal(10_000)
TOLERANCE_PERCENT = 5.0


@pytest.mark.parametrize("salary", ["9800", "10000", "10499.99"])
def test_passes_when_the_numbers_are_close(salary: str) -> None:
    assert is_within_tolerance(Decimal(salary), SALARY_CREDIT, TOLERANCE_PERCENT)


@pytest.mark.parametrize("salary", ["9499.99", "10500.01"])
def test_fails_just_past_the_limit_on_either_side(salary: str) -> None:
    assert not is_within_tolerance(Decimal(salary), SALARY_CREDIT, TOLERANCE_PERCENT)


def test_passes_right_on_the_limit_even_for_a_percent_a_float_cannot_hold() -> None:
    assert is_within_tolerance(Decimal(10_010), SALARY_CREDIT, 0.1)


def test_nothing_but_zero_is_close_to_zero() -> None:
    assert is_within_tolerance(Decimal(0), Decimal(0), TOLERANCE_PERCENT)
    assert not is_within_tolerance(Decimal(1), Decimal(0), TOLERANCE_PERCENT)
