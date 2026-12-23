"""What a case is: one customer going through one approved pipeline, with what they uploaded."""

from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict

# Where a case stands:
# collecting: the customer uploads their documents.
CaseStatus = Literal["collecting"]

# The kinds of file a customer can upload.
ContentType = Literal["application/pdf", "image/jpeg", "image/png"]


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


class UploadedDocument(NewDocument):
    """A saved upload, with its id and when it was uploaded."""

    document_id: str
    uploaded_at: datetime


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
    created_at: datetime
    # The newest upload of each document. A replaced one is kept in the store, but isn't here.
    documents: list[UploadedDocument]
