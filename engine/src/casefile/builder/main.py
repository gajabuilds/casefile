"""The builder's entry points: every action the API can ask the builder for.

Each one runs its steps in the order of the Flow 1 diagram.
"""

from uuid import uuid4

from casefile.api.routes.builder.setup_pipeline.models import PipelineRequest
from casefile.builder.receive.main import receive_request


async def setup_pipeline(request: PipelineRequest) -> str:
    """Set up a KYC pipeline from the admin's request and return its id."""
    # 1. Receive request: reject it unless it is a KYC request.
    await receive_request(request)

    # Nothing is saved yet. When pipelines are saved, the store makes this id.
    return f"pip_{uuid4().hex}"
