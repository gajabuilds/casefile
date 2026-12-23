"""The not_expired check: a date, such as a passport's expiry date, hasn't passed."""

from datetime import date


def is_not_expired(expires_on: date, today: date) -> bool:
    """Whether the date is today or later: a passport is still valid on its last day."""
    return expires_on >= today
