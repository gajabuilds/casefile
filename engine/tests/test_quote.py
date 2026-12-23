"""Tests for the Quote exists guardrail: whether the model's quoted words are in a text."""

from casefile.quote import has_words, is_quoted, stops_before_list

# The page writes a curly apostrophe, as many do; a model often copies it as a straight one.
CURLY_APOSTROPHE = "\u2019"
TEXT = (
    f"Article 4: Banks shall verify the customer{CURLY_APOSTROPHE}s national address, "
    "using **Wasel** records."
)

# A rule that opens a list with a colon, the way text read from a PDF runs its bullets together.
LIST_TEXT = (
    "Firms are prohibited from dealing/transacting with persons which are: "
    "• Designated by the United Nations • Listed by the national authority."
)


def test_is_quoted_passes_a_quote_that_differs_only_in_case_spacing_and_punctuation() -> None:
    assert is_quoted("banks SHALL verify   the customer's national address", TEXT)


def test_is_quoted_passes_a_quote_without_the_texts_markdown() -> None:
    assert is_quoted("address, using Wasel records", TEXT)


def test_is_quoted_fails_words_the_text_does_not_have() -> None:
    assert not is_quoted("Banks shall collect two utility bills", TEXT)


def test_is_quoted_fails_a_quote_that_matches_only_part_of_a_word() -> None:
    assert not is_quoted("anks shall verify the", TEXT)


def test_has_words_takes_a_quote_of_any_length_but_not_an_empty_one() -> None:
    assert has_words("address", TEXT)
    assert not has_words("passport", TEXT)
    assert not has_words("", "")


def test_is_quoted_fails_a_quote_too_short_to_prove_anything() -> None:
    assert not is_quoted("national address", TEXT)


def test_stops_before_list_finds_a_quote_that_stops_at_the_colon_before_its_list() -> None:
    assert stops_before_list(
        "prohibited from dealing/transacting with persons which are", LIST_TEXT
    )


def test_stops_before_list_finds_it_whatever_the_case_spacing_and_punctuation() -> None:
    quote = "prohibited from   dealing - transacting with PERSONS which are"

    assert stops_before_list(quote, LIST_TEXT)


def test_stops_before_list_passes_a_quote_that_holds_its_list() -> None:
    quote = "dealing/transacting with persons which are: Designated by the United Nations"

    assert not stops_before_list(quote, LIST_TEXT)


def test_stops_before_list_passes_a_quote_with_no_colon_after_it() -> None:
    assert not stops_before_list("Banks shall verify the customer's national address", TEXT)


def test_stops_before_list_passes_a_quote_the_text_does_not_have() -> None:
    assert not stops_before_list("Banks must not deal with persons who are", LIST_TEXT)
