"""What a KYC pipeline is: its statuses, and what its research found. Shared by every layer."""

from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

from casefile.errors import ErrorCode

# Where a pipeline stands, for the admin:
# researching: step 1 accepted the request, and research runs in the background; wait.
# sources_ready: research found the pages; the admin reviews them next, and may edit them.
# sources_confirmed: the admin confirmed the pages; the checks are drafted from them next.
# failed: research stopped; error_code says why, and the admin tries again.
# Drafting and approval add their statuses when they're built (Data Design, section 2).
PipelineStatus = Literal["researching", "sources_ready", "sources_confirmed", "failed"]

# Who put a page in the list: research, or the admin at review.
SourceOrigin = Literal["ai", "admin"]


class Intent(BaseModel):
    """What the admin asked for, in the admin's own terms."""

    country: str = Field(description="The country, exactly as the admin gave it.")
    customer: str = Field(description="The kind of customer, exactly as the admin gave it.")
    product: str = Field(description="The product, exactly as the admin gave it.")
    documents: list[str] = Field(
        description="The documents the admin named, in their words. Empty when they named none."
    )
    summary: str = Field(description="One sentence: what the admin wants.")


class Source(BaseModel):
    """An official page for one area. Its url and title come from the search, never the model.

    Its quote is the model's, but code kept it only because those words are in the page's text.
    A page the admin added has their link as its title, and no reason or quote: nothing has read
    it yet.
    """

    url: str
    title: str
    reason: str | None
    # None on a page the admin added, and on pages saved before research quoted them.
    quote: str | None = None
    # Pages saved before the admin could add any were all research's.
    origin: SourceOrigin = "ai"


class ResearchArea(BaseModel):
    """A KYC area the request needs, why it needs it, and the official pages found for it."""

    area: str
    reason: str
    sources: list[Source]


class Research(BaseModel):
    """What step 2 returns, for the admin to review: what they asked for, its areas, the pages."""

    intent: Intent
    areas: list[ResearchArea]


class NewPipeline(BaseModel):
    """A request that step 1 accepted, ready to be saved as a pipeline."""

    model_config = ConfigDict(frozen=True, extra="forbid")

    country: str
    customer: str
    product: str
    instruction: str


class Pipeline(BaseModel):
    """A saved pipeline: what the admin asked for, where its research stands, and what it found."""

    model_config = ConfigDict(frozen=True, extra="forbid")

    pipeline_id: str
    country: str
    customer: str
    product: str
    instruction: str
    created_at: datetime
    status: PipelineStatus
    error_code: ErrorCode | None
    research: Research | None
