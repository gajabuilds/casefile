"""What the customer sends to fetch their case, and what comes back."""

from datetime import datetime
from typing import Self

from pydantic import BaseModel, ConfigDict
from pydantic.alias_generators import to_camel

from casefile.case import Case, CaseStatus, ContentType, DocumentStatus, UploadedDocument


class FetchCaseRequest(BaseModel):
    """The case the customer asks for. Its fields are read from the URL path, by name."""

    case_id: str


class CaseDocument(BaseModel):
    """One file the customer uploaded: which document it is for, and what its check says."""

    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True)

    document_id: str
    # The document's name in the pipeline's rule set, such as "iqama".
    type: str
    file_name: str
    content_type: ContentType
    size_bytes: int
    page_count: int
    uploaded_at: datetime
    # checking until the AI has looked at the file. Only a confirmed file counts as done.
    status: DocumentStatus
    # For a wrong_document: the name of the customer's other document it looks like, if any.
    looks_like: str | None

    @classmethod
    def from_document(cls, document: UploadedDocument) -> Self:
        """The upload as the API shows it: without where the engine keeps the file."""
        return cls(
            document_id=document.document_id,
            type=document.type,
            file_name=document.file_name,
            content_type=document.content_type,
            size_bytes=document.size_bytes,
            page_count=document.page_count,
            uploaded_at=document.uploaded_at,
            status=document.status,
            looks_like=document.looks_like,
        )


class FetchCaseResponse(BaseModel):
    """Who the customer is, their pipeline, where their case stands, and what they uploaded."""

    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True)

    case_id: str
    # The pipeline's rule set says which documents each kind of customer uploads.
    pipeline_id: str
    # Which of those kinds this customer is: empty when none fits, so they upload only the
    # documents every customer does.
    customer_groups: list[str]
    status: CaseStatus
    created_at: datetime
    # The newest upload of each document the customer uploaded so far.
    documents: list[CaseDocument]

    @classmethod
    def from_case(cls, case: Case) -> Self:
        """The case as the API shows it. Every route that returns a case uses this."""
        return cls(
            case_id=case.case_id,
            pipeline_id=case.pipeline_id,
            customer_groups=case.customer_groups,
            status=case.status,
            created_at=case.created_at,
            documents=[CaseDocument.from_document(document) for document in case.documents],
        )
