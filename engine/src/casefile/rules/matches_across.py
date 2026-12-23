"""The matches_across check: a fact, such as the customer's name, is the same on two documents."""

from datetime import date
from decimal import Decimal

from casefile.quote import words_of
from casefile.rules.registry import FactKind


def is_match(first: str, second: str, kind: FactKind) -> bool:
    """Whether two values say the same, however each document writes them.

    Text matches when it has the same words. Their order doesn't count, as a passport can show a
    surname first. A name with a word more or less doesn't match: a person decides on that one.
    """
    match kind:
        case "date":
            return date.fromisoformat(first) == date.fromisoformat(second)
        case "number":
            return Decimal(first) == Decimal(second)
        case "text":
            return sorted(words_of(first)) == sorted(words_of(second))
