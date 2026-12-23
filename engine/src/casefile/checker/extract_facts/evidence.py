"""Whether a fact the model read is proven: its value is in its quote, and its quote on its page.

Pure functions, no AI. problem_with() says why a fact isn't proven, in words the model can act on.
"""

import re
from datetime import date

from casefile.checker.extract_facts.schema import FoundFact
from casefile.config import settings
from casefile.quote import has_words, words_of
from casefile.rules.registry import FactKind

# A run of digits, such as the 30 and the 2027 in "30 November 2027". It matches Arabic digits too.
DIGITS = re.compile(r"\d+")

# A number with its separators, such as "22,900.00" or "22.900,00".
NUMBER = re.compile(r"\d[\d.,]*")

# A year is often written with its last two digits, such as 30/11/27.
CENTURY = 100


def problem_with(found: FoundFact, kind: FactKind, page_texts: list[str]) -> str | None:
    """Why the fact isn't proven by the document, or None when it is."""
    is_real_page = 1 <= found.page <= len(page_texts)
    if not is_real_page:
        return f"there is no page {found.page}"

    if not is_in_quote(found.value, kind, found.quote):
        return f'the quote "{found.quote}" doesn\'t show the {kind} {found.value}'

    if is_on_page(found, page_texts) or is_scan(page_texts[found.page - 1]):
        return None

    return f'the words "{found.quote}" aren\'t on page {found.page}, next to each other'


def is_on_page(found: FoundFact, page_texts: list[str]) -> bool:
    """Whether code finds the quote in its page's text. Never on a photo: it has no text."""
    return has_words(found.quote, page_texts[found.page - 1])


def is_scan(page_text: str) -> bool:
    """Whether the page is a picture: it has no text, or only what a scanner app stamps on it."""
    return len(words_of(page_text)) <= settings.scan_max_words


def is_in_quote(value: str, kind: FactKind, quote: str) -> bool:
    """Whether the quote shows the value. A true quote beside a wrong value proves nothing."""
    match kind:
        case "date":
            return is_date_in_quote(value, quote)
        case "number":
            return is_number_in_quote(value, quote)
        case "text":
            return is_text_in_quote(value, quote)


def is_date_in_quote(value: str, quote: str) -> bool:
    """Whether the value is a real date, and the quote has its day and its year.

    The month isn't looked for: it is often a word, in any language.
    """
    try:
        day = date.fromisoformat(value)
    except ValueError:
        return False

    numbers = {int(digits) for digits in DIGITS.findall(quote)}
    has_day = day.day in numbers
    has_year = day.year in numbers or day.year % CENTURY in numbers
    return has_day and has_year


def is_number_in_quote(value: str, quote: str) -> bool:
    """Whether the value is a number, and the quote has it, with whichever separators."""
    number = to_number(value)
    if number is None:
        return False

    for written in NUMBER.findall(quote):
        with_point = to_number(written.replace(",", ""))
        with_comma = to_number(written.replace(".", "").replace(",", "."))
        if number in (with_point, with_comma):
            return True

    return False


def to_number(written: str) -> float | None:
    """The number these characters write, or None when they write none."""
    try:
        # A number can end a sentence, as in "SAR 14,000."
        return float(written.rstrip("."))
    except ValueError:
        return None


def is_text_in_quote(value: str, quote: str) -> bool:
    """Whether every word of the value is in the quote, in any order.

    A card can show a surname before the first names, so the order may differ.
    """
    value_words = words_of(value)
    quote_words = words_of(quote)
    has_value = len(value_words) > 0
    return has_value and all(word in quote_words for word in value_words)
