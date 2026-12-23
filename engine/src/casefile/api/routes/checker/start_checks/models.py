"""What comes back when a customer submits their documents. The request has no body."""

from casefile.api.routes.checker.fetch_case.models import FetchCaseResponse


class StartChecksResponse(FetchCaseResponse):
    """The case, its documents being read in the background."""
