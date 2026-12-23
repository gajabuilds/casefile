"""What step 6, Draft config, asks the model for: the documents to collect, and a rule per check.

The rules the step saves are in casefile/rules/rule.py. Here the model names
each rule's requirement by the number code gave it, and code copies that requirement's quote in.
"""

from pydantic import BaseModel, Field

from casefile.rules.registry import Operator
from casefile.rules.rule import DocumentType, Severity


class DraftedRule(BaseModel):
    """One check the model drafts, on a document's fact, for one numbered requirement."""

    rule_id: str = Field(
        description="A short snake_case name, unique in this answer, such as utility_bill_recent."
    )
    requirement: str = Field(
        description="The number of the requirement it checks, exactly as given, such as R3."
    )
    description: str = Field(description="At most 12 words the admin reads: what it makes sure of.")
    operator: Operator = Field(description="Which check, as the instructions list them.")
    document: str = Field(description="The document it reads, by its name in documents.")
    fact: str | None = Field(
        description="The fact it reads on that document, by its name. Null for required_document."
    )
    compare_document: str | None = Field(
        description="matches_across and within_tolerance only: the other document. Else null."
    )
    compare_fact: str | None = Field(
        description="matches_across and within_tolerance only: the fact on the other document. "
        "Else null."
    )
    max_age_days: int | None = Field(
        description="max_age only: how many days old the date may be. Else null."
    )
    tolerance_percent: float | None = Field(
        description="within_tolerance only: how far apart the two numbers may be, in percent. "
        "Else null."
    )
    severity: Severity = Field(
        description="fix when the customer can fix it by uploading again, fail when the admin "
        "must look."
    )


class SkippedRequirement(BaseModel):
    """A requirement no check can test on a document, and why."""

    requirement: str = Field(description="Its number, exactly as given, such as R4.")
    reason: str = Field(description="At most 12 words the admin reads: why no check fits.")


class Draft(BaseModel):
    """The model's answer: the documents, the rules, and the requirements no check fits."""

    documents: list[DocumentType] = Field(description="Each document the rules read, once.")
    rules: list[DraftedRule]
    skipped: list[SkippedRequirement] = Field(
        description="The requirements no check can test. Empty when each has a rule."
    )
