"""What step 5, Reflect, asks the model for: the problems it finds among the requirements.

The notes the step saves are part of a pipeline, so they live in casefile/pipeline.py, where each
kind is explained. A gap, an area with no requirement, needs no model: code finds it.
"""

from typing import Literal

from pydantic import BaseModel, Field

from casefile.pipeline import Requirement

# The problems the model looks for: every ReviewNoteKind in casefile/pipeline.py but the gap.
FlagKind = Literal[
    "missing",
    "conflict",
    "unclear",
    "not_for_this_request",
    "not_a_customer_check",
    "out_of_date",
    "not_what_the_page_says",
    "duplicate",
]


class NumberedRequirement(BaseModel):
    """A requirement, the area it is for, and the number code gives it so the model can name it."""

    number: str
    area: str
    requirement: Requirement


class Flag(BaseModel):
    """One problem the model found: the requirements it is about, or where something is missing."""

    kind: FlagKind = Field(description="Which kind of problem, as the instructions list them.")
    requirements: list[str] = Field(
        description="The numbers of the requirements it is about, exactly as given, such as R3. "
        "Empty for missing."
    )
    area: str | None = Field(
        default=None,
        description="Only for missing: the area it belongs to, exactly as listed, or null when "
        "none of them fits.",
    )
    note: str = Field(description="At most 12 words the admin reads first: the problem.")
    detail: str = Field(
        description="One or two short sentences for the admin who opens it: why, with the numbers "
        "the requirements give."
    )
    fixed_description: str | None = Field(
        default=None,
        description="Only for not_what_the_page_says: the requirement's plain words rewritten to "
        "say exactly what its quote says, at most 25 words. Null for every other kind.",
    )


class Flags(BaseModel):
    """The model's answer: every problem it found. Empty when there is none."""

    flags: list[Flag]
