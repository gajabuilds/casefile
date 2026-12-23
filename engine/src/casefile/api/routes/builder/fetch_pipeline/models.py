"""What the admin sends to fetch a KYC pipeline, and what comes back."""

from datetime import datetime
from typing import Self

from pydantic import BaseModel, ConfigDict
from pydantic.alias_generators import to_camel

from casefile.errors import ErrorCode
from casefile.pipeline import Pipeline, PipelineStatus, Research, RuleSet


class FetchPipelineRequest(BaseModel):
    """The pipeline the admin asks for. Its fields are read from the URL path, by name."""

    pipeline_id: str


class FetchPipelineResponse(BaseModel):
    """What the admin asked for, where the pipeline stands, and what its research found."""

    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True)

    pipeline_id: str
    # What the admin asked for, as they gave it, so a page opened later can show the request.
    country: str
    customer: str
    product: str
    instruction: str
    created_at: datetime
    status: PipelineStatus
    error_code: ErrorCode | None
    # What research found, for the admin to review: set once the status is sources_ready.
    research: Research | None
    # The drafted rules, with the admin's edits: set once the status is draft.
    rule_set: RuleSet | None
    # When the admin approved the rules: set once the status is approved.
    approved_at: datetime | None

    @classmethod
    def from_pipeline(cls, pipeline: Pipeline) -> Self:
        """The pipeline as the API shows it. Every route that returns a pipeline uses this."""
        return cls(
            pipeline_id=pipeline.pipeline_id,
            country=pipeline.country,
            customer=pipeline.customer,
            product=pipeline.product,
            instruction=pipeline.instruction,
            created_at=pipeline.created_at,
            status=pipeline.status,
            error_code=pipeline.error_code,
            research=pipeline.research,
            rule_set=pipeline.rule_set,
            approved_at=pipeline.approved_at,
        )
