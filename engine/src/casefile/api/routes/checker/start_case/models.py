"""What the customer sends to start a case, and what comes back.

StartCaseRequest is also the checker's input: checker.main.start_case() takes it as is.
"""

from pydantic import BaseModel, ConfigDict
from pydantic.alias_generators import to_camel

from casefile.api.routes.checker.fetch_case.models import FetchCaseResponse


class StartCaseRequest(BaseModel):
    """The pipeline the customer goes through, and which of its kinds of customer they are."""

    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True, extra="forbid")

    pipeline_id: str
    # In the words the pipeline's documents use in onlyFor, such as "Foreign residents". Empty
    # when every document is for every customer, or when no kind fits.
    customer_groups: list[str]


class StartCaseResponse(FetchCaseResponse):
    """The new case, collecting the customer's documents."""
