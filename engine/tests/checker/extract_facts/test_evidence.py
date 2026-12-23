"""Tests for a fact's evidence: its value is in its quote, and its quote is on its page."""

import pytest

from casefile.checker.extract_facts.evidence import is_in_quote, is_on_page, is_scan, problem_with
from casefile.rules.registry import FactKind
from tests.uploads import make_found_fact

PAGE = (
    "Residence permit of the Kingdom, issued to the person named here. "
    "Full name Ahmed Samir Hassan Expiry date 30 November 2027"
)
EXPIRY_QUOTE = "Expiry date 30 November 2027"


def test_problem_with_finds_none_when_the_value_and_its_quote_are_on_the_page() -> None:
    found = make_found_fact(1, "2027-11-30", EXPIRY_QUOTE)

    assert problem_with(found, "date", [PAGE]) is None


def test_problem_with_names_a_quote_the_page_does_not_have() -> None:
    found = make_found_fact(1, "2035-11-30", "Expiry date 30 November 2035")

    problem = problem_with(found, "date", [PAGE])

    assert problem == (
        'the words "Expiry date 30 November 2035" aren\'t on page 1, next to each other'
    )


def test_problem_with_names_a_value_its_quote_does_not_show() -> None:
    found = make_found_fact(1, "2035-11-30", EXPIRY_QUOTE)

    problem = problem_with(found, "date", [PAGE])

    assert problem == f'the quote "{EXPIRY_QUOTE}" doesn\'t show the date 2035-11-30'


@pytest.mark.parametrize("page", [0, 2])
def test_problem_with_names_a_page_the_document_does_not_have(page: int) -> None:
    found = make_found_fact(1, "2027-11-30", EXPIRY_QUOTE, page=page)

    assert problem_with(found, "date", [PAGE]) == f"there is no page {page}"


def test_problem_with_looks_only_on_the_page_the_fact_names() -> None:
    found = make_found_fact(1, "2027-11-30", EXPIRY_QUOTE, page=1)
    other_page = PAGE.replace("2027", "2026")

    assert problem_with(found, "date", [other_page, PAGE]) is not None


@pytest.mark.parametrize("scan_text", ["", "Scanned with CamScanner"])
def test_problem_with_lets_a_scans_quote_pass_as_there_is_no_text_to_look_in(
    scan_text: str,
) -> None:
    found = make_found_fact(1, "2027-11-30", EXPIRY_QUOTE)

    assert problem_with(found, "date", [scan_text]) is None
    assert not is_on_page(found, [scan_text])


def test_problem_with_still_needs_a_scans_quote_to_show_the_value() -> None:
    found = make_found_fact(1, "2035-11-30", EXPIRY_QUOTE)

    assert problem_with(found, "date", [""]) is not None


@pytest.mark.parametrize(("words", "expected"), [(10, True), (11, False)])
def test_is_scan_only_with_no_more_words_than_a_scanner_apps_stamp(
    words: int, *, expected: bool
) -> None:
    assert is_scan("word " * words) is expected


@pytest.mark.parametrize(
    ("value", "kind", "quote", "expected"),
    [
        pytest.param("2027-11-30", "date", "Expiry 30/11/27", True, id="short-year"),
        pytest.param("2027-11-30", "date", "٣٠ نوفمبر ٢٠٢٧", True, id="arabic-digits"),
        pytest.param("2027-11-13", "date", EXPIRY_QUOTE, False, id="another-day"),
        pytest.param("2026-11-30", "date", EXPIRY_QUOTE, False, id="another-year"),
        pytest.param("30 November 2027", "date", EXPIRY_QUOTE, False, id="date-written-wrong"),
        pytest.param("22900", "number", "Balance: SAR 22,900.00", True, id="commas"),
        pytest.param("22900.5", "number", "Saldo 22.900,50 EUR", True, id="points"),
        pytest.param("14000", "number", "Salary is SAR 14,000.", True, id="ends-a-sentence"),
        pytest.param("229", "number", "Balance: SAR 22,900.00", False, id="another-number"),
        pytest.param("a lot", "number", "He earns a lot", False, id="not-a-number"),
        pytest.param("Ahmed Hassan", "text", "Surname HASSAN Name Ahmed", True, id="reordered"),
        pytest.param("Ahmed Ali", "text", "Full name Ahmed Hassan", False, id="another-name"),
        pytest.param("", "text", "Full name", False, id="nothing"),
    ],
)
def test_is_in_quote_only_when_the_quote_shows_the_value(
    value: str, kind: FactKind, quote: str, *, expected: bool
) -> None:
    assert is_in_quote(value, kind, quote) is expected
