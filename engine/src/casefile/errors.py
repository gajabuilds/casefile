"""Errors the engine raises on purpose. The API turns each one into an HTTP response."""


class RequestRejectedError(Exception):
    """The admin's request can't be accepted. The reason is written for the admin to read."""

    def __init__(self, reason: str) -> None:
        """Keep the reason, so the API can show it."""
        super().__init__(reason)
        self.reason = reason
