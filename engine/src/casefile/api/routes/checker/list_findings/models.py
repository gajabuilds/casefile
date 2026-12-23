"""What comes back when the admin reads what the rules found on a case."""

from typing import Self

from pydantic import BaseModel, ConfigDict
from pydantic.alias_generators import to_camel

from casefile.api.routes.checker.decide_case.models import CaseDecision
from casefile.api.routes.checker.fetch_case.models import CaseEvidence
from casefile.case import Case, Finding, FindingStatus


class FindingItem(BaseModel):
    """What one rule found, with its evidence."""

    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True)

    # The rule's id in the pipeline's rule set.
    rule_id: str
    # pass; fix, for the customer to put right; fail, for the admin to look at; or review, when
    # a fact the rule compares wasn't found, so nobody can tell.
    status: FindingStatus
    # What the rule found, such as "The iqama is valid until 30 Nov 2027."
    message: str
    # Each document the rule read: two when it compares them.
    evidence: list[CaseEvidence]

    @classmethod
    def from_finding(cls, finding: Finding) -> Self:
        """The finding as the admin sees it."""
        return cls(
            rule_id=finding.rule_id,
            status=finding.status,
            message=finding.message,
            evidence=[CaseEvidence.from_evidence(evidence) for evidence in finding.evidence],
        )


class ListFindingsResponse(BaseModel):
    """Every finding of the case's last check, and what the admin decided on them."""

    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True)

    # In the order the pipeline lists its rules. Empty until the case is checked.
    items: list[FindingItem]
    # Null until the admin decides.
    decision: CaseDecision | None

    @classmethod
    def from_case(cls, case: Case) -> Self:
        """The case's findings and decision as the API shows them."""
        decision = case.decision
        return cls(
            items=[FindingItem.from_finding(finding) for finding in case.findings],
            decision=None if decision is None else CaseDecision.from_decision(decision),
        )
