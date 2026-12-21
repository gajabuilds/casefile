"""The builder's entry points: every action the API can ask the builder for.

Each one runs its steps in the order of the Flow 1 diagram.
"""

from uuid import uuid4

from pydantic import BaseModel

from casefile.api.routes.builder.setup_pipeline.models import PipelineRequest
from casefile.builder.receive.main import receive_request
from casefile.builder.research.main import research_sources


class PipelineSetup(BaseModel):
    """A new pipeline: its id."""

    pipeline_id: str


async def setup_pipeline(request: PipelineRequest) -> PipelineSetup:
    """Set up a KYC pipeline from the admin's request, research it, and return its id."""
    # 1. Receive request: reject it unless it is a KYC request.
    await receive_request(request)

    # 2. Research: what the admin wants, the KYC areas it needs, and official pages for each.
    _research = await research_sources(request)

    # Nothing is saved yet. When pipelines are saved, the store makes this id.
    return PipelineSetup(pipeline_id=f"pip_{uuid4().hex}")
