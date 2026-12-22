"""What the admin sends to research a pipeline again, and what comes back."""

from pydantic import BaseModel, ConfigDict
from pydantic.alias_generators import to_camel

from casefile.api.routes.builder.setup_pipeline.models import PipelineRequest
from casefile.pipeline import PipelineStatus


class StartResearchRequest(PipelineRequest):
    """The pipeline's request, as saved for Try again or changed for Edit request.

    The same fields and rules as a new pipeline's request: camelCase, unknown fields rejected.
    """

    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True, extra="forbid")


class StartResearchResponse(BaseModel):
    """The pipeline, researching again under the same id."""

    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True)

    pipeline_id: str
    status: PipelineStatus
