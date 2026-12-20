"""What the admin sends to fetch a KYC pipeline, and what comes back."""

from pydantic import BaseModel, ConfigDict
from pydantic.alias_generators import to_camel

from casefile.pipeline import PipelineStatus


class FetchPipelineRequest(BaseModel):
    """The pipeline the admin asks for. Its fields are read from the URL path, by name."""

    pipeline_id: str


class FetchPipelineResponse(BaseModel):
    """The pipeline the admin asked for."""

    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True)

    pipeline_id: str
    status: PipelineStatus
