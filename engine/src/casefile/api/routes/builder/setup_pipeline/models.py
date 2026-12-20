"""What the admin sends to set up a KYC pipeline, and what comes back."""

from typing import Annotated

from pydantic import AnyUrl, BaseModel, ConfigDict, StringConstraints, UrlConstraints
from pydantic.alias_generators import to_camel

# A field the admin must fill in: spaces around it are dropped, and it can't be empty.
RequiredText = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1)]

# A page the admin already trusts. Only secure links are accepted.
SourceUrl = Annotated[AnyUrl, UrlConstraints(allowed_schemes=["https"])]


class SetupPipelineRequest(BaseModel):
    """The admin's request for a new KYC pipeline."""

    # JSON is camelCase, Python is snake_case. Unknown fields are rejected, not ignored.
    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True, extra="forbid")

    country: RequiredText
    customer: RequiredText
    product: RequiredText
    sources: list[SourceUrl] = []
    instruction: RequiredText


class SetupPipelineResponse(BaseModel):
    """The id of the new pipeline."""

    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True)

    pipeline_id: str
