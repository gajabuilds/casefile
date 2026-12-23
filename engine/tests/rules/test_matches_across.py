"""Tests for the matches_across check."""

import pytest

from casefile.rules.matches_across import is_match


@pytest.mark.parametrize(
    "written",
    [
        pytest.param("Ahmed Samir Al-Hassan", id="the-same"),
        pytest.param("AHMED SAMIR AL HASSAN", id="capitals-and-no-hyphen"),
        pytest.param("AL-HASSAN, Ahmed Samir", id="surname-first"),
    ],
)
def test_text_matches_however_each_document_writes_it(written: str) -> None:
    assert is_match("Ahmed Samir Al-Hassan", written, "text")


@pytest.mark.parametrize(
    "written",
    [
        pytest.param("Omar Khalid Ali", id="another-name"),
        pytest.param("Ahmed Hassan", id="a-word-less"),
        pytest.param("Ahmed Samir Samir Hassan", id="a-word-twice"),
        pytest.param("Ahmed Samir Hasan", id="another-spelling"),
    ],
)
def test_text_with_any_other_word_does_not_match(written: str) -> None:
    assert not is_match("Ahmed Samir Hassan", written, "text")


def test_dates_match_only_on_the_same_day() -> None:
    assert is_match("1990-03-14", "1990-03-14", "date")
    # The same three numbers in another order are another day.
    assert not is_match("2027-10-11", "2027-11-10", "date")


def test_numbers_match_by_what_they_are_worth() -> None:
    assert is_match("14000.50", "14000.5", "number")
    assert not is_match("14000.50", "14000.05", "number")
