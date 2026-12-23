"""What comes back when the admin asks for a pipeline's rules. The request has no body."""

from casefile.api.routes.builder.fetch_pipeline.models import FetchPipelineResponse


class StartDraftingResponse(FetchPipelineResponse):
    """The pipeline, drafting its rules from its requirements in the background."""
