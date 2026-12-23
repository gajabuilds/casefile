"""What comes back when the admin approves a pipeline. The request has no body."""

from casefile.api.routes.builder.fetch_pipeline.models import FetchPipelineResponse


class ApprovePipelineResponse(FetchPipelineResponse):
    """The approved pipeline: its rules can't change any more."""
