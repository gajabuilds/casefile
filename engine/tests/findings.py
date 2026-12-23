"""Documents as they were read, what the rules found on them, and their case, made in memory."""

from datetime import UTC, datetime

from casefile.case import (
    Case,
    CaseStatus,
    Evidence,
    Fact,
    Finding,
    FindingStatus,
    UploadedDocument,
)
from casefile.rules.registry import FactKind
from tests.uploads import make_new_document


def make_fact(name: str, value: str | None, kind: FactKind = "text") -> Fact:
    """A fact found on page 1 in its own words, or one not found when the value is None."""
    if value is None:
        return Fact(name=name, kind=kind, status="not_found")

    return Fact(name=name, kind=kind, status="verified", value=value, page=1, quote=value)


def make_read_document(document_type: str, *facts: Fact) -> UploadedDocument:
    """A confirmed upload with these facts read from it. Its id says which document it is."""
    return UploadedDocument(
        **make_new_document("case_1", document_type).model_dump(),
        document_id=f"doc_{document_type}",
        uploaded_at=datetime(2026, 12, 23, tzinfo=UTC),
        status="confirmed",
        facts=list(facts),
    )


def make_evidence(document: UploadedDocument) -> Evidence:
    """This upload as a rule read it: an expiry date that has passed."""
    return Evidence(
        document=document.type,
        document_id=document.document_id,
        page=1,
        quote="Expiry date 30 November 2025",
    )


def make_finding(
    status: FindingStatus,
    *evidence: Evidence,
    rule_id: str = "not_expired_check",
    message: str = "What the rule found.",
) -> Finding:
    """What one rule said about the documents in its evidence."""
    return Finding(rule_id=rule_id, status=status, message=message, evidence=list(evidence))


def make_case(
    status: CaseStatus, documents: list[UploadedDocument], findings: list[Finding]
) -> Case:
    """A case with these uploads, and what its last check found."""
    return Case(
        case_id="case_1",
        pipeline_id="pip_1",
        customer_groups=[],
        status=status,
        error_code=None,
        created_at=datetime(2026, 12, 23, tzinfo=UTC),
        documents=documents,
        findings=findings,
        decision=None,
    )
