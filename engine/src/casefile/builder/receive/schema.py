"""What step 1's Scope check returns."""

from pydantic import BaseModel, Field


class ScopeVerdict(BaseModel):
    """Whether the admin's request belongs in Casefile, and why."""

    reason: str = Field(description="One sentence the admin can read.")
    in_scope: bool
