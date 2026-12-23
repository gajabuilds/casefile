"""Tests for the max_age check."""

from datetime import date, timedelta

from casefile.rules.max_age import is_within_max_age

TODAY = date(2026, 12, 23)
MAX_AGE_DAYS = 90


def test_passes_when_the_date_is_recent() -> None:
    assert is_within_max_age(date(2026, 12, 1), MAX_AGE_DAYS, TODAY)


def test_fails_when_the_date_is_one_day_too_old() -> None:
    too_old = TODAY - timedelta(days=MAX_AGE_DAYS + 1)

    assert not is_within_max_age(too_old, MAX_AGE_DAYS, TODAY)


def test_passes_on_the_oldest_day_allowed_and_on_today() -> None:
    oldest_allowed = TODAY - timedelta(days=MAX_AGE_DAYS)

    assert is_within_max_age(oldest_allowed, MAX_AGE_DAYS, TODAY)
    assert is_within_max_age(TODAY, MAX_AGE_DAYS, TODAY)


def test_fails_when_the_date_is_in_the_future() -> None:
    assert not is_within_max_age(TODAY + timedelta(days=1), MAX_AGE_DAYS, TODAY)
