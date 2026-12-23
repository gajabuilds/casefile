"""The within_tolerance check: two numbers, such as a salary on two documents, are close enough."""

from decimal import Decimal

WHOLE_PERCENT = 100


def is_within_tolerance(first: Decimal, second: Decimal, tolerance_percent: float) -> bool:
    """Whether the first number is at most this many percent away from the second."""
    # Through text, so 0.1 percent is exactly 0.1, and a number right on the limit passes.
    share = Decimal(str(tolerance_percent)) / WHOLE_PERCENT
    difference = abs(first - second)
    return difference <= abs(second) * share
