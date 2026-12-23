"""What comes back when the admin lists the KYC pipelines."""

from datetime import datetime

from pydantic import BaseModel, ConfigDict
from pydantic.alias_generators import to_camel

from casefile.errors import ErrorCode
from casefile.pipeline import PipelineStatus


class PipelineItem(BaseModel):
    """One pipeline in the list: what was asked for, and where it stands.

    Its research is left out: fetch the pipeline by its id for that.
    """

    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True)

    pipeline_id: str
    country: str
    customer: str
    product: str
    created_at: datetime
    status: PipelineStatus
    error_code: ErrorCode | None
    # When the admin approved it: null until they do.
    approved_at: datetime | None


class ListPipelinesResponse(BaseModel):
    """Every pipeline, newest first. A list is an object with items, so fields can be added."""

    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True)

    items: list[PipelineItem]
