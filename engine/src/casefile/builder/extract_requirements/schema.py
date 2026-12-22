"""What step 4, Extract requirements, asks the model for: the requirements one page states.

What the step returns, each area's requirements, is part of a pipeline, so it lives in
casefile/pipeline.py.
"""

from pydantic import BaseModel, Field


class FoundRequirement(BaseModel):
    """One requirement the model found on the page, for one area."""

    area: str = Field(description="The area it is for, named exactly as in the list of areas.")
    description: str = Field(
        description="At most 25 words the admin reads: what must be collected, verified or "
        "checked. Only what the quote says."
    )
    quote: str = Field(
        description="Words copied exactly from the page, at least 6 in a row, that state it."
    )


class FoundRequirements(BaseModel):
    """The model's answer: what one page requires, for the areas it was confirmed for."""

    requirements: list[FoundRequirement]
