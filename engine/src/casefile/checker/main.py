"""The checker's entry points: every action the API can ask the checker for.

So far a customer can start a case. It has no file per step yet: uploading and checking their
documents, the steps of the Flow 2 diagram, come next.
"""

from casefile.api.routes.checker.start_case.models import StartCaseRequest
from casefile.case import Case, NewCase
from casefile.errors import ConflictError, InputError
from casefile.pipeline import Pipeline
from casefile.rules.rule import DocumentType
from casefile.store.repository.case import create_case
from casefile.store.repository.pipeline import get_pipeline


async def start_case(request: StartCaseRequest) -> Case:
    """Start a customer's case on an approved pipeline, once it has a document to ask them for."""
    pipeline = await get_pipeline(request.pipeline_id)
    documents = approved_documents(pipeline)

    customer_groups = known_groups(request.customer_groups, documents)
    ensure_something_to_upload(customer_groups, documents)

    new_case = NewCase(pipeline_id=pipeline.pipeline_id, customer_groups=customer_groups)
    return await create_case(new_case)


def approved_documents(pipeline: Pipeline) -> list[DocumentType]:
    """The documents the pipeline asks for, or ConflictError unless the admin approved it.

    Until then its rules can still change, so no customer starts on them.
    """
    is_approved = pipeline.status == "approved"

    if is_approved and pipeline.rule_set is not None:
        return pipeline.rule_set.documents

    message = f"pipeline {pipeline.pipeline_id}: it isn't approved, so no case can start on it"
    raise ConflictError(message)


def known_groups(chosen: list[str], documents: list[DocumentType]) -> list[str]:
    """The groups the customer chose, each once, or InputError for one no document names."""
    groups = [document.only_for for document in documents if document.only_for is not None]
    unknown = [group for group in chosen if group not in groups]

    if unknown:
        message = f"this pipeline has no customers called {', '.join(unknown)}"
        raise InputError(message)

    return list(dict.fromkeys(chosen))


def ensure_something_to_upload(customer_groups: list[str], documents: list[DocumentType]) -> None:
    """Raise InputError when no document is for this customer: there would be nothing to check."""
    has_a_document = any(is_uploaded_by(document, customer_groups) for document in documents)

    if not has_a_document:
        message = "no document is for this customer: every one is for a group they didn't choose"
        raise InputError(message)


def is_uploaded_by(document: DocumentType, customer_groups: list[str]) -> bool:
    """A document is for every customer, or only for the group it names."""
    is_for_everyone = document.only_for is None
    return is_for_everyone or document.only_for in customer_groups
