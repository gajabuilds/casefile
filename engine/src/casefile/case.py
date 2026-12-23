"""What a case is: one customer going through one approved pipeline, with what they uploaded.

findings_to_fix() and can_replace() say what the customer can still do on it, so the checker and
the API can't disagree.
"""

from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict

from casefile.errors import ErrorCode
from casefile.rules.registry import FactKind

# Where a case stands:
# collecting: the customer uploads their documents, then submits them. Also where a check that
#   didn't finish hands them back; error_code says why, and the customer submits again.
# checking: the customer submitted. The facts the rules need are read from each document, then
#   the rules are checked; wait.
# needs_fix: a rule found something the customer can put right. They replace that document, then
#   submit again.
# in_review: nothing for the customer to fix. The rest is for the admin.
# approved, rejected: the admin decided, for good.
CaseStatus = Literal["collecting", "checking", "needs_fix", "in_review", "approved", "rejected"]

# The kinds of file a customer can upload.
ContentType = Literal["application/pdf", "image/jpeg", "image/png"]

# Where Confirm document stands on an upload:
# checking: the AI is looking at the file.
# confirmed: it is the document we asked for, whole and readable. Only this one counts as done.
# wrong_document, unreadable, incomplete: the customer uploads another file.
# check_failed: the AI gave no answer, so nobody knows yet. The customer uploads it again.
DocumentStatus = Literal[
    "checking",
    "confirmed",
    "wrong_document",
    "unreadable",
    "incomplete",
    "check_failed",
]

# How sure we are of a fact:
# verified: code found its quote in the page's text.
# unverified: read from a photo or a scan, which has no text for code to look in.
# not_found: the document doesn't show it, or the model couldn't prove it.
FactStatus = Literal["verified", "unverified", "not_found"]

# What one rule says about the customer's documents:
# pass: the documents do what the rule asks.
# fix: they don't, and the customer can put it right, such as by uploading a newer bill.
# fail: they don't, and the admin must look, such as a name that differs on two documents.
# review: nobody can tell, as a fact the rule compares wasn't found. The admin looks at it.
FindingStatus = Literal["pass", "fix", "fail", "review"]

# The admin's two answers to a case. The case's status becomes the same word.
DecisionOutcome = Literal["approved", "rejected"]


class NewDocument(BaseModel):
    """A customer's file that passed File safety and is in the file store, ready to be recorded."""

    model_config = ConfigDict(frozen=True, extra="forbid")

    case_id: str
    # Which of the pipeline's documents it is, by name, such as "iqama".
    type: str
    # What the customer called the file, only to show it back to them.
    file_name: str
    # Where the file store keeps it.
    file_path: str
    content_type: ContentType
    size_bytes: int
    page_count: int


class DocumentCheck(BaseModel):
    """What Confirm document says about an upload."""

    model_config = ConfigDict(frozen=True, extra="forbid")

    status: DocumentStatus
    # For a wrong document: which other document on the customer's list it looks like, by name.
    # None when it looks like none of them, and for every other status.
    looks_like: str | None = None


class Fact(BaseModel):
    """One fact the rules need, as the AI read it on a customer's document, with its evidence."""

    model_config = ConfigDict(frozen=True, extra="forbid")

    # As the pipeline's documents list it, such as "expiry_date".
    name: str
    kind: FactKind
    status: FactStatus
    # A date is written 2027-11-30, a number 14000.50, and text as the document has it. These
    # three are None only when the fact is not_found.
    value: str | None = None
    page: int | None = None
    quote: str | None = None


class UploadedDocument(NewDocument, DocumentCheck):
    """A saved upload, with its id, when it was uploaded, and what its check says so far."""

    document_id: str
    uploaded_at: datetime
    # None until the customer submits and the document is read.
    facts: list[Fact] | None = None


class Evidence(BaseModel):
    """One document a rule read, and the words on it that show the fact."""

    model_config = ConfigDict(frozen=True, extra="forbid")

    # Which of the pipeline's documents it is, by name, and the upload the rule read.
    document: str
    document_id: str
    # None when the rule reads no fact, or the fact wasn't found.
    page: int | None
    quote: str | None


class Finding(BaseModel):
    """What one rule says about the customer's documents, with its evidence."""

    model_config = ConfigDict(frozen=True, extra="forbid")

    # The rule's id in the pipeline's rule set.
    rule_id: str
    status: FindingStatus
    # What a person reads, such as "The iqama expired on 30 Nov 2025."
    message: str
    # Each document the rule read: two when it compares them.
    evidence: list[Evidence]


class Decision(BaseModel):
    """The admin's final call on a case, with why."""

    model_config = ConfigDict(frozen=True, extra="forbid")

    decision_id: str
    outcome: DecisionOutcome
    # For the business's own records. The customer never sees it.
    reason: str
    decided_at: datetime


class NewCase(BaseModel):
    """A customer ready to start: the pipeline they go through, and which customers they are."""

    model_config = ConfigDict(frozen=True, extra="forbid")

    pipeline_id: str
    # Which of the pipeline's kinds of customer this one is, in the words its documents use in
    # only_for, such as "Foreign residents". Empty when none of them fits. It decides which
    # documents they upload, so nobody is asked for one they can't have.
    customer_groups: list[str]


class Case(BaseModel):
    """A saved case: who the customer is, their pipeline, where they stand, and their documents."""

    model_config = ConfigDict(frozen=True, extra="forbid")

    case_id: str
    pipeline_id: str
    customer_groups: list[str]
    status: CaseStatus
    # Why the last check didn't finish. None when none failed.
    error_code: ErrorCode | None
    created_at: datetime
    # The newest upload of each document. A replaced one is kept in the store, but isn't here.
    documents: list[UploadedDocument]
    # What each rule said the last time they were checked. Empty until then.
    findings: list[Finding]
    # None until the admin decides.
    decision: Decision | None


class CaseSummary(BaseModel):
    """A case in the admin's list: what it is for, who the customer is, and where it stands."""

    model_config = ConfigDict(frozen=True, extra="forbid")

    case_id: str
    # The pipeline's own country and product.
    country: str
    product: str
    customer_groups: list[str]
    status: CaseStatus
    created_at: datetime


def findings_to_fix(case: Case) -> list[Finding]:
    """What the customer still has to fix.

    A finding is settled once a document it read is replaced, until the rules are checked again.
    """
    current_ids = [document.document_id for document in case.documents]
    to_fix = [finding for finding in case.findings if finding.status == "fix"]
    return [finding for finding in to_fix if is_about(finding, current_ids)]


def is_about(finding: Finding, document_ids: list[str]) -> bool:
    """Whether every document the finding read is one of these."""
    return all(evidence.document_id in document_ids for evidence in finding.evidence)


def can_replace(case: Case, document_type: str) -> bool:
    """Whether the customer can upload another file for this document now.

    Any document until they submit. After that, only one a rule asked them to fix, as often as
    they need until they submit again.
    """
    if case.status == "collecting":
        return True

    if case.status != "needs_fix":
        return False

    to_fix = [finding for finding in case.findings if finding.status == "fix"]
    named = [evidence.document for finding in to_fix for evidence in finding.evidence]
    return document_type in named
