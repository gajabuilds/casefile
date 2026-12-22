"""What step 2, Research, asks the model for: its plan and its picks.

What research returns, Research, is part of a pipeline, so it lives in casefile/pipeline.py.
"""

from pydantic import BaseModel, Field

from casefile.pipeline import Intent


class PlannedArea(BaseModel):
    """One KYC area the request needs, and what to search for to find its official rules."""

    area: str = Field(description="The area's name in lowercase snake_case, such as identity.")
    reason: str = Field(description="At most 15 words the admin reads: why the request needs it.")
    queries: list[str] = Field(description="Web searches that find the official rules for it.")


class AskedCheck(BaseModel):
    """A check the admin's request asks for, and the area in the plan that covers it."""

    check: str = Field(description="The check, in the admin's words, such as screen for sanctions.")
    area: str = Field(description="The area in the plan that covers it, named exactly as there.")


class SearchPlan(BaseModel):
    """The model's first answer: what the admin wants, where to search, and what for each area."""

    intent: Intent
    asked_checks: list[AskedCheck] = Field(
        description="Each check the admin asks for, with its area. Empty when they name none."
    )
    official_sites: list[str] = Field(
        description="The domains of the country's official sources, such as sama.gov.sa."
    )
    areas: list[PlannedArea]


class SourcePick(BaseModel):
    """A page the model picked from the search results, as an official source for one area."""

    area: str = Field(description="The area it is for, named exactly as in the list of areas.")
    url: str = Field(description="The page's url, copied exactly from the search results.")
    reason: str = Field(
        description="At most 15 words the admin reads: what the page is, and why it is official."
    )
    quote: str = Field(
        description="Words copied exactly from the page's content, showing it covers the area."
    )


class SourcePicks(BaseModel):
    """The model's second answer: the pages it picked from the search results."""

    picks: list[SourcePick]
