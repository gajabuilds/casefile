"""What the admin sends to set up a KYC pipeline, and what comes back.

PipelineRequest is also the builder's input: builder.main.setup_pipeline() takes it as is.
"""

from typing import Annotated

from pydantic import AnyUrl, BaseModel, ConfigDict, StringConstraints, UrlConstraints
from pydantic.alias_generators import to_camel

from casefile.pipeline import PipelineStatus

# A field the admin must fill in: spaces around it are dropped, and it can't be empty.
RequiredText = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1)]

# A page the admin already trusts. Only secure links are accepted.
SourceUrl = Annotated[AnyUrl, UrlConstraints(allowed_schemes=["https"])]


class PipelineRequest(BaseModel):
    """What the admin asks for. Its field rules are step 1's Valid request guardrail."""

    country: RequiredText
    customer: RequiredText
    product: RequiredText
    sources: list[SourceUrl] = []
    instruction: RequiredText


class SetupPipelineRequest(PipelineRequest):
    """The admin's request as JSON: camelCase, and unknown fields are rejected, not ignored."""

    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True, extra="forbid")


class SetupPipelineResponse(BaseModel):
    """The new pipeline: its id, and its status, researching, while research runs."""

    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True)

    pipeline_id: str
    status: PipelineStatus
