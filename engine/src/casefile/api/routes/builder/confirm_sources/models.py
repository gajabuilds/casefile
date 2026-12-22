"""What comes back when the admin confirms a pipeline's sources. The request has no body."""

from casefile.api.routes.builder.fetch_pipeline.models import FetchPipelineResponse


class ConfirmSourcesResponse(FetchPipelineResponse):
    """The pipeline with its sources confirmed, saving a copy of each page in the background."""
