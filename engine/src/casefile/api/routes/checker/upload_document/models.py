"""What the customer sends to upload a document, and what comes back.

UploadDocumentRequest is also the checker's input: checker.main.upload_document() takes it as is.
"""

from fastapi import UploadFile
from pydantic import BaseModel, ConfigDict

from casefile.api.routes.checker.fetch_case.models import CaseDocument


class UploadDocumentRequest(BaseModel):
    """The file, and which document it is. Its fields are read from a multipart form, by name."""

    model_config = ConfigDict(extra="forbid")

    # The document's name in the pipeline's rule set, such as "iqama".
    type: str
    file: UploadFile


class UploadDocumentResponse(CaseDocument):
    """The upload as saved, being checked. It is the one that counts until it is replaced."""
