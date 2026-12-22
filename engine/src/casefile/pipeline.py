"""What a KYC pipeline is: its statuses, what its research found, and what its pages require.

Shared by every layer.
"""

from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

from casefile.errors import ErrorCode

# Where a pipeline stands, for the admin:
# researching: step 1 accepted the request, and research runs in the background; wait.
# sources_ready: research found the pages; the admin reviews them next, and may edit them. Also
#   where saving the pages hands them back, when a page can't be saved or the saving stopped.
# saving_pages: the admin confirmed the pages, and step 3 saves a copy of each; wait.
# extracting: every page has its saved copy, and step 4 lists the requirements in each; wait.
# requirements_ready: each area lists its requirements; the checks are drafted from them next.
# failed: research stopped; error_code says why, and the admin tries again.
# Drafting and approval add their statuses when they're built (Data Design, section 2).
PipelineStatus = Literal[
    "researching",
    "sources_ready",
    "saving_pages",
    "extracting",
    "requirements_ready",
    "failed",
]

# A pipeline in one of these has work running in the background, so it takes no other work.
RUNNING_STATUSES: list[PipelineStatus] = ["researching", "saving_pages", "extracting"]

# Who put a page in the list: research, or the admin at review.
SourceOrigin = Literal["ai", "admin"]

# Whether a page's copy is saved: pending until step 3 reads it, then saved, or blocked when it
# can't be used.
SourceStatus = Literal["pending", "saved", "blocked"]

# Why a page is blocked. unreachable: the reader couldn't open it, such as a link that answers 404.
# too_short: too few words to be a regulation, such as an error page. too_long: more words than
# the steps that read a page in full can take.
PageProblem = Literal["unreachable", "too_short", "too_long"]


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
    # Every page starts pending; step 3 saves a copy, or blocks it with the problem.
    status: SourceStatus = "pending"
    problem: PageProblem | None = None


class Requirement(BaseModel):
    """One thing an area's rules require, in plain words, with the words of the page that say so.

    Its quote is the model's, but code kept it only because those words are on the saved copy of
    the page at url.
    """

    description: str
    quote: str
    url: str


class ResearchArea(BaseModel):
    """A KYC area the request needs, why, its official pages, and what those pages require."""

    area: str
    reason: str
    sources: list[Source]
    # Empty until step 4 reads the saved pages, and on research saved before it could.
    requirements: list[Requirement] = Field(default_factory=list[Requirement])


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
