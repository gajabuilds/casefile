"""What a case is: one customer going through one approved pipeline. Shared by every layer."""

from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict

# Where a case stands:
# collecting: the customer uploads their documents.
CaseStatus = Literal["collecting"]


class NewCase(BaseModel):
    """A customer ready to start: the pipeline they go through, and which customers they are."""

    model_config = ConfigDict(frozen=True, extra="forbid")

    pipeline_id: str
    # Which of the pipeline's kinds of customer this one is, in the words its documents use in
    # only_for, such as "Foreign residents". Empty when none of them fits. It decides which
    # documents they upload, so nobody is asked for one they can't have.
    customer_groups: list[str]


class Case(BaseModel):
    """A saved case: who the customer is, the pipeline they go through, and where they stand."""

    model_config = ConfigDict(frozen=True, extra="forbid")

    case_id: str
    pipeline_id: str
    customer_groups: list[str]
    status: CaseStatus
    created_at: datetime
