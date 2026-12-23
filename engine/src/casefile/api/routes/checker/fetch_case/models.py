"""What the customer sends to fetch their case, and what comes back."""

from datetime import datetime
from typing import Self

from pydantic import BaseModel, ConfigDict
from pydantic.alias_generators import to_camel

from casefile.case import Case, CaseStatus


class FetchCaseRequest(BaseModel):
    """The case the customer asks for. Its fields are read from the URL path, by name."""

    case_id: str


class FetchCaseResponse(BaseModel):
    """Who the customer is, the pipeline they go through, and where their case stands."""

    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True)

    case_id: str
    # The pipeline's rule set says which documents each kind of customer uploads.
    pipeline_id: str
    # Which of those kinds this customer is: empty when none fits, so they upload only the
    # documents every customer does.
    customer_groups: list[str]
    status: CaseStatus
    created_at: datetime

    @classmethod
    def from_case(cls, case: Case) -> Self:
        """The case as the API shows it. Every route that returns a case uses this."""
        return cls(
            case_id=case.case_id,
            pipeline_id=case.pipeline_id,
            customer_groups=case.customer_groups,
            status=case.status,
            created_at=case.created_at,
        )
