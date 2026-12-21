"""What step 2, Research, asks the model for: its plan and its picks.

What research returns, Research, is part of a pipeline, so it lives in casefile/pipeline.py.
"""

from pydantic import BaseModel, Field

from casefile.pipeline import Intent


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
