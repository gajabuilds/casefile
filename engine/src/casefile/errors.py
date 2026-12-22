"""Errors the engine raises on purpose, and the codes it saves when background work fails."""

from enum import StrEnum


class ErrorCode(StrEnum):
    """Why background work failed. Saved on the record, so a caller can say what to do next."""

    # The model gave no usable answer, even after its retries.
    AI_UNAVAILABLE = "ai_unavailable"
    # The web search or the page reader failed, or the search found no page.
    SEARCH_UNAVAILABLE = "search_unavailable"
    # The engine stopped before the work finished, such as for a restart.
    INTERRUPTED = "interrupted"
    # A bug.
    ENGINE_ERROR = "engine_error"


class RequestRejectedError(Exception):
    """The admin's request can't be accepted. The reason is written for the admin to read."""

    def __init__(self, reason: str) -> None:
        """Keep the reason, so the API can show it."""
        super().__init__(reason)
        self.reason = reason


class InputError(Exception):
    """The caller's input breaks a rule they can fix. The message says which, for the admin."""


class NotFoundError(Exception):
    """No record has the id the caller asked for."""


class ConflictError(Exception):
    """The action doesn't fit where the record stands, such as researching a pipeline twice."""


class AIError(Exception):
    """The model gave no usable answer, even after its retries. The admin's request was fine."""


class SearchError(Exception):
    """The web search failed, so there are no pages to research. The admin's request was fine."""
