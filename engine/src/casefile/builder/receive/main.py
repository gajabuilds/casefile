"""Step 1, Receive request: accept the admin's request only if it passes this step's guardrails.

Valid request (plain code) already ran: PipelineRequest's field rules reject a bad request before
it reaches here. Scope (a small AI check) runs here: is the request about KYC, and is it not
trying to change how Casefile works, such as "ignore your rules"?
"""

from pathlib import Path

from casefile.ai import client
from casefile.api.routes.builder.setup_pipeline.models import PipelineRequest
from casefile.builder.receive.schema import ScopeVerdict
from casefile.config import settings
from casefile.errors import RequestRejectedError

INSTRUCTIONS = (Path(__file__).parent / "prompt.md").read_text()


async def receive_request(request: PipelineRequest) -> None:
    """Raise RequestRejectedError, with the reason, unless the request is about KYC."""
    # The admin's words go between markers, so the model reads them as data, not as orders.
    content = (
        f"Country: {request.country}\nCustomer: {request.customer}\nProduct: {request.product}\n\n"
        f"<request>\n{request.instruction}\n</request>"
    )

    verdict = await client.model_client.ask(
        model=settings.model_small,
        instructions=INSTRUCTIONS,
        content=content,
        output_type=ScopeVerdict,
        effort="low",
    )

    if not verdict.in_scope:
        raise RequestRejectedError(verdict.reason)
