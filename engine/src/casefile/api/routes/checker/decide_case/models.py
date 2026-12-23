"""What the admin sends to decide a case, and what comes back.

DecideCaseRequest is also the checker's input: checker.main.decide_case() takes it as is.
"""

from datetime import datetime
from typing import Annotated, Self

from pydantic import BaseModel, ConfigDict, StringConstraints
from pydantic.alias_generators import to_camel

from casefile.case import Decision, DecisionOutcome


class DecideCaseRequest(BaseModel):
    """The admin's answer to a case, and why. The customer never sees the reason."""

    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True, extra="forbid")

    outcome: DecisionOutcome
    # Spaces around it are dropped, and it can't be empty.
    reason: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1)]


class CaseDecision(BaseModel):
    """The admin's decision on a case, as saved."""

    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True)

    decision_id: str
    outcome: DecisionOutcome
    reason: str
    decided_at: datetime

    @classmethod
    def from_decision(cls, decision: Decision) -> Self:
        """The decision as the API shows it."""
        return cls(**decision.model_dump())


class DecideCaseResponse(CaseDecision):
    """The new decision. The case's status is now its outcome."""
