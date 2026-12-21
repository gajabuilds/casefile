"""What step 2, Research, works with: the model's plan, its picks, and the research it returns."""

from pydantic import BaseModel, Field


class Intent(BaseModel):
    """What the admin asked for, in the admin's own terms."""

    country: str = Field(description="The country, exactly as the admin gave it.")
    customer: str = Field(description="The kind of customer, exactly as the admin gave it.")
    product: str = Field(description="The product, exactly as the admin gave it.")
    documents: list[str] = Field(
        description="The documents the admin named, in their words. Empty when they named none."
    )
    summary: str = Field(description="One sentence: what the admin wants.")


class PlannedArea(BaseModel):
    """One KYC area the request needs, and what to search for to find its official rules."""

    area: str = Field(description="The area's name in lowercase snake_case, such as identity.")
    reason: str = Field(description="One sentence the admin reads: why this request needs it.")
    queries: list[str] = Field(description="Web searches that find the official rules for it.")


class SearchPlan(BaseModel):
    """The model's first answer: what the admin wants, and what to search for each area."""

    intent: Intent
    areas: list[PlannedArea]


class SourcePick(BaseModel):
    """A page the model picked from the search results, as an official source for one area."""

    area: str = Field(description="The area it is for, named exactly as in the list of areas.")
    url: str = Field(description="The page's url, copied exactly from the search results.")
    reason: str = Field(
        description="One sentence the admin reads: what the page is, and why it is official."
    )


class SourcePicks(BaseModel):
    """The model's second answer: the pages it picked from the search results."""

    picks: list[SourcePick]


class Source(BaseModel):
    """An official page for one area. Its url and title come from the search, never the model."""

    url: str
    title: str
    reason: str


class ResearchArea(BaseModel):
    """A KYC area the request needs, why it needs it, and the official pages found for it."""

    area: str
    reason: str
    sources: list[Source]


class Research(BaseModel):
    """What step 2 returns, for the admin to review: what they asked for, its areas, the pages."""

    intent: Intent
    areas: list[ResearchArea]
