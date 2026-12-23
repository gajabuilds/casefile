"""The max_age check: a date, such as a bill's issue date, is recent enough."""

from datetime import date


def is_within_max_age(dated: date, max_age_days: int, today: date) -> bool:
    """Whether the date is at most this many days ago.

    A date in the future fails: no bill is issued tomorrow, so it proves nothing about today.
    """
    age_days = (today - dated).days
    return 0 <= age_days <= max_age_days
