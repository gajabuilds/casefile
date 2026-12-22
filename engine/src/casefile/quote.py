"""The quote guardrails: whether the model's quoted words are really in a text, and whole.

Quote exists: every step that keeps the model's evidence uses it, with its own text. Research
checks a page's quote against the search's piece of that page, step 4 checks a requirement's quote
against the saved page, and the checker will check a fact's quote against the customer's document.

Quote holds its list: step 4 also checks that a quote doesn't stop at a colon, just before the
list that says what the rule is about.
"""

import re

from casefile.config import settings

# Anything that isn't a letter, a digit or a space: quote marks, dashes and markdown. A quote is
# compared word by word, because a text and the model write these differently.
NOT_A_WORD = re.compile(r"[^\w\s]")

# What may stand between two of a quote's words in the text: spaces, punctuation and markdown.
BETWEEN_WORDS = r"\W+"

# The text right after a quote opens a list: a colon, after any spaces.
OPENS_A_LIST = re.compile(r"\s*:")


def is_quoted(quote: str, text: str) -> bool:
    """Whether the quote has enough words to prove something, and those words are in the text.

    Case, spacing and punctuation don't count, so a model that writes a curly quote mark as a
    straight one, or drops a page's markdown, still quotes the text.
    """
    quote_words = words_of(quote)
    has_enough_words = len(quote_words) >= settings.quote_min_words

    # Spaces around both, so the quote matches whole words only: "ank must" is not in "bank must".
    padded_quote = f" {' '.join(quote_words)} "
    padded_text = f" {' '.join(words_of(text))} "
    is_in_text = padded_quote in padded_text

    return has_enough_words and is_in_text


def words_of(text: str) -> list[str]:
    """The text's words, in lower case, without punctuation."""
    plain = NOT_A_WORD.sub(" ", text)
    return plain.lower().split()


def stops_before_list(quote: str, text: str) -> bool:
    """Whether the quote stops where the text goes on with a colon, before the list it opens.

    "Firms must not deal with persons who are" stops before the list in "...persons who are:
    • designated by the United Nations". Such a quote is on the page, but proves nothing until
    the list says who. Case, spacing and punctuation don't count, as for is_quoted.
    """
    quote_words = words_of(quote)
    has_words = len(quote_words) > 0

    if not has_words:
        return False

    for match in quote_pattern(quote_words).finditer(text):
        rest = text[match.end() :]
        if OPENS_A_LIST.match(rest):
            return True

    return False


def quote_pattern(quote_words: list[str]) -> re.Pattern[str]:
    """The quote's words as they may stand in the text: whole words, anything but words between."""
    escaped_words = [re.escape(word) for word in quote_words]
    joined = BETWEEN_WORDS.join(escaped_words)
    return re.compile(rf"(?<!\w){joined}(?!\w)", re.IGNORECASE)
