"""The Quote exists guardrail: whether the model's quoted words are really in a text.

Every step that keeps the model's evidence uses it, with its own text: research checks a page's
quote against the search's piece of that page, step 4 checks a requirement's quote against the
saved page, and the checker will check a fact's quote against the customer's document.
"""

import re

from casefile.config import settings

# Anything that isn't a letter, a digit or a space: quote marks, dashes and markdown. A quote is
# compared word by word, because a text and the model write these differently.
NOT_A_WORD = re.compile(r"[^\w\s]")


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
