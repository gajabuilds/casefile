"""Tests for the Quote exists guardrail: whether the model's quoted words are in a text."""

from casefile.quote import is_quoted

# The page writes a curly apostrophe, as many do; a model often copies it as a straight one.
CURLY_APOSTROPHE = "\u2019"
TEXT = (
    f"Article 4: Banks shall verify the customer{CURLY_APOSTROPHE}s national address, "
    "using **Wasel** records."
)


def test_is_quoted_passes_a_quote_that_differs_only_in_case_spacing_and_punctuation() -> None:
    assert is_quoted("banks SHALL verify   the customer's national address", TEXT)


def test_is_quoted_passes_a_quote_without_the_texts_markdown() -> None:
    assert is_quoted("address, using Wasel records", TEXT)


def test_is_quoted_fails_words_the_text_does_not_have() -> None:
    assert not is_quoted("Banks shall collect two utility bills", TEXT)


def test_is_quoted_fails_a_quote_that_matches_only_part_of_a_word() -> None:
    assert not is_quoted("anks shall verify the", TEXT)


def test_is_quoted_fails_a_quote_too_short_to_prove_anything() -> None:
    assert not is_quoted("national address", TEXT)
