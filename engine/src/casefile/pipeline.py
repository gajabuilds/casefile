"""What a KYC pipeline is: its statuses, what its research found, and what its pages require.

Also the notes step 5 leaves on each area's requirements, for the admin, and the rules step 6
drafts from them. Shared by every layer.
"""

from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field
from pydantic.alias_generators import to_camel

from casefile.errors import ErrorCode
from casefile.rules.rule import DocumentType, Rule

# Where a pipeline stands, for the admin:
# researching: step 1 accepted the request, and research runs in the background; wait.
# sources_ready: research found the pages; the admin reviews them next, and may edit them. Also
#   where saving the pages hands them back, when a page can't be saved or the saving stopped.
# saving_pages: the admin confirmed the pages, and step 3 saves a copy of each; wait.
# extracting: every page has its saved copy; step 4 lists the requirements in each, and step 5
#   checks them as a whole; wait.
# drafting: each area lists its requirements, with step 5's notes on them, and step 6 drafts a
#   rule for each one it can check on a document; wait.
# requirements_ready: drafting stopped and handed the requirements back; error_code says why, and
#   the admin asks for the rules again. With no error_code, the requirements were listed before
#   drafting ran by itself.
# draft: the pipeline's rule set holds the drafted rules, for the admin to edit and approve.
# approved: the admin approved the rules, so the pipeline never changes again.
# failed: research stopped; error_code says why, and the admin tries again.
PipelineStatus = Literal[
    "researching",
    "sources_ready",
    "saving_pages",
    "extracting",
    "drafting",
    "requirements_ready",
    "draft",
    "approved",
    "failed",
]

# A pipeline in one of these has work running in the background, so it takes no other work.
RUNNING_STATUSES: list[PipelineStatus] = ["researching", "saving_pages", "extracting", "drafting"]

# Who put a page in the list: research, or the admin at review.
SourceOrigin = Literal["ai", "admin"]

# Whether a page's copy is saved: pending until step 3 reads it, then saved, or blocked when it
# can't be used.
SourceStatus = Literal["pending", "saved", "blocked"]

# Why a page is blocked. unreachable: the reader couldn't open it, such as a link that answers 404.
# too_short: too few words to be a regulation, such as an error page. too_long: more words than
# the steps that read a page in full can take.
PageProblem = Literal["unreachable", "too_short", "too_long"]

# What a note from step 5 says. Four kinds are mistakes in step 4's reading, which code fixes:
# not_for_this_request, not_a_customer_check, not_what_the_page_says and duplicate. The others need
# the admin to settle them. Drafting doesn't wait: a noted requirement still gets its rule.
# gap: an area has no requirement, so its pages don't say what to check. Code finds it.
# missing: the admin asked for a check or document no requirement covers at all, such as
#   sanctions screening with no requirement about screening.
# conflict: two or more requirements disagree, such as two amounts for the same check.
# unclear: it doesn't say what to check or when, such as "where the risk is higher", unmeasured.
# not_for_this_request: it is for another kind of customer, product or country, such as
#   companies when the customers are people.
# not_a_customer_check: it is about the firm's own systems or records, such as what a receipt shows.
# out_of_date: its page's own words say it was replaced or repealed.
# not_what_the_page_says: its plain words say more or less than its quote, such as "must" where
#   the quote says "may".
# duplicate: two or more ask for the same thing, so drafting would make the same check twice.
ReviewNoteKind = Literal[
    "gap",
    "missing",
    "conflict",
    "unclear",
    "not_for_this_request",
    "not_a_customer_check",
    "out_of_date",
    "not_what_the_page_says",
    "duplicate",
]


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


class ReviewNote(BaseModel):
    """Something step 5 found about the requirements: a question for the admin, or a fix it made.

    Its requirements are copies of the ones it is about, with their quotes; a gap or a missing note
    has none. A fix keeps them as they were before the fix, so the admin sees what changed. Code
    kept the note only because those requirements exist, so it never points at something made up.
    """

    # The API sends notes inside a pipeline's research, and JSON fields are camelCase: isFixed.
    # The database keeps Python's names, so a note reads back by either.
    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True)

    kind: ReviewNoteKind
    # What the admin reads first: a short line, at most two on screen.
    note: str
    # Why, for the admin who opens it. None on a gap, and on notes saved before it existed.
    detail: str | None = None
    # Whether code already fixed it, such as a duplicate removed. If not, the admin settles it.
    is_fixed: bool = False
    requirements: list[Requirement]


class ResearchArea(BaseModel):
    """A KYC area the request needs, why, its official pages, and what those pages require."""

    area: str
    reason: str
    sources: list[Source]
    # Empty until step 4 reads the saved pages, and on research saved before it could.
    requirements: list[Requirement] = Field(default_factory=list[Requirement])
    # Empty until step 5 checks the requirements, and when it found nothing to settle.
    notes: list[ReviewNote] = Field(default_factory=list[ReviewNote])


class Research(BaseModel):
    """What step 2 returns, for the admin to review: what they asked for, its areas, the pages."""

    intent: Intent
    areas: list[ResearchArea]
    # Step 5's notes about the whole request rather than one area: something the admin asked for
    # that no area covers, and every fix code made. Empty until step 5 checks the requirements.
    notes: list[ReviewNote] = Field(default_factory=list[ReviewNote])


class UncheckedRequirement(BaseModel):
    """A requirement step 6 drafted no rule for, and why, so the admin knows to check it by hand."""

    model_config = ConfigDict(frozen=True, extra="forbid")

    area: str
    requirement: Requirement
    # A short line the admin reads, such as "Screening a sanctions list isn't a document check."
    reason: str


class RuleSet(BaseModel):
    """What step 6 drafts: the documents to collect, a rule for each check, and what has none.

    A pipeline has one, with the admin's edits. To change the rules once it is approved, the admin
    sets up a new pipeline.
    """

    model_config = ConfigDict(frozen=True, extra="forbid")

    # Each document a rule reads, once, with the facts the rules read on it.
    documents: list[DocumentType]
    rules: list[Rule]
    unchecked: list[UncheckedRequirement]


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
    # Its rules: None until step 6 drafts them, and again once research restarts.
    rule_set: RuleSet | None
    # When the admin approved it: None until they do.
    approved_at: datetime | None
