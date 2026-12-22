"""What the admin sends to edit a pipeline's sources, and what comes back."""

from pydantic import BaseModel, ConfigDict, Field
from pydantic.alias_generators import to_camel

from casefile.pipeline import Research


class ReviewedArea(BaseModel):
    """One area the admin keeps, with the pages they keep or add, each by its link."""

    model_config = ConfigDict(
        alias_generator=to_camel,
        populate_by_name=True,
        extra="forbid",
        str_strip_whitespace=True,
    )

    area: str
    source_urls: list[str]


class UpdateSourcesRequest(BaseModel):
    """The admin's review: the description in their words, and the areas and pages they keep.

    Only links are sent. A page research found keeps its own title, reason and quote on the
    engine, so the browser can't change the evidence. An area or page left out is removed.
    """

    model_config = ConfigDict(
        alias_generator=to_camel,
        populate_by_name=True,
        extra="forbid",
        str_strip_whitespace=True,
    )

    summary: str = Field(min_length=1)
    areas: list[ReviewedArea] = Field(min_length=1)


class UpdateSourcesResponse(Research):
    """The research as saved with the admin's review, still waiting for them to confirm it."""
