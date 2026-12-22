"""What the admin sends to fetch a KYC pipeline, and what comes back."""

from datetime import datetime

from pydantic import BaseModel, ConfigDict
from pydantic.alias_generators import to_camel

from casefile.errors import ErrorCode
from casefile.pipeline import PipelineStatus, Research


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
