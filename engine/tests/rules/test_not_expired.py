"""Tests for the not_expired check."""

from datetime import date

from casefile.rules.not_expired import is_not_expired

TODAY = date(2026, 12, 23)


def test_passes_when_the_date_is_in_the_future() -> None:
    assert is_not_expired(date(2027, 11, 30), TODAY)


def test_fails_when_the_date_has_passed() -> None:
    assert not is_not_expired(date(2026, 12, 22), TODAY)


def test_passes_on_the_last_day_it_is_valid() -> None:
    assert is_not_expired(TODAY, TODAY)
