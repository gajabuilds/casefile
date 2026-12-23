"""What a case is: one customer going through one approved pipeline, with what they uploaded."""

from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict

from casefile.errors import ErrorCode
from casefile.rules.registry import FactKind

# Where a case stands:
# collecting: the customer uploads their documents, then submits them. Also where a check that
#   didn't finish hands them back; error_code says why, and the customer submits again.
# checking: the customer submitted, and the facts the rules need are read from each document; wait.
# in_review: every document is read. Nothing more for the customer to do.
CaseStatus = Literal["collecting", "checking", "in_review"]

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
