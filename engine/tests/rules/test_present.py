"""Tests for the present check."""

from casefile.rules.present import is_present


def test_passes_when_the_document_shows_the_fact() -> None:
    assert is_present("Salary")


def test_fails_when_the_fact_was_not_found() -> None:
    assert not is_present(None)


def test_passes_when_the_value_is_zero() -> None:
    assert is_present("0")
