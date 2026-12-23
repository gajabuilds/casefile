"""What comes back when the admin lists the cases."""

from datetime import datetime

from pydantic import BaseModel, ConfigDict
from pydantic.alias_generators import to_camel

from casefile.case import CaseStatus


class CaseItem(BaseModel):
    """One case in the list: what it is for, and where it stands.

    Its documents and findings are left out: fetch the case by its id for those.
    """

    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True)

    case_id: str
    # The country and product of the pipeline it is on.
    country: str
    product: str
    # Which kinds of customer this one is, such as "Foreign residents".
    customer_groups: list[str]
    # in_review waits for the admin's decision.
    status: CaseStatus
    created_at: datetime


class ListCasesResponse(BaseModel):
    """Every case, newest first. A list is an object with items, so fields can be added."""

    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True)

    items: list[CaseItem]
