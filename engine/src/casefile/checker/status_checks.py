"""What each of the customer's actions needs of where their pipeline and their case stand.

Like the builder's status_checks.py: each check returns what the action works on, or raises
ConflictError when it can't happen now, such as a file replaced while the documents are checked.
"""

from casefile.case import Case, can_replace, findings_to_fix
from casefile.errors import ConflictError
from casefile.pipeline import Pipeline, RuleSet
from casefile.rules.rule import DocumentType


def approved_rules(pipeline: Pipeline) -> RuleSet:
    """The pipeline's documents and rules, or ConflictError unless the admin approved them.

    Until then they can still change, so no customer starts on them.
    """
    is_approved = pipeline.status == "approved"

    if is_approved and pipeline.rule_set is not None:
        return pipeline.rule_set

    message = f"pipeline {pipeline.pipeline_id}: it isn't approved, so no case can start on it"
    raise ConflictError(message)


def ensure_can_replace(case: Case, document_type: str) -> None:
    """Raise ConflictError when a submitted document has nothing to fix, or is being checked."""
    if not can_replace(case, document_type):
        message = f"case {case.case_id}: its {document_type} was submitted, with nothing to fix"
        raise ConflictError(message)


def ensure_every_one_confirmed(case: Case, asked_for: list[DocumentType]) -> None:
    """Raise ConflictError unless each document the customer is asked for is confirmed."""
    confirmed = [document.type for document in case.documents if document.status == "confirmed"]
    missing = [document.name for document in asked_for if document.name not in confirmed]

    if missing:
        message = f"case {case.case_id}: not confirmed yet: {', '.join(missing)}"
        raise ConflictError(message)


def ensure_everything_fixed(case: Case) -> None:
    """Raise ConflictError while a document the last check asked to fix isn't replaced.

    The same file would only get the same findings.
    """
    rule_ids = [finding.rule_id for finding in findings_to_fix(case)]

    if rule_ids:
        message = f"case {case.case_id}: not fixed yet: {', '.join(rule_ids)}"
        raise ConflictError(message)
