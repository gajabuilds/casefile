"""The checker's entry points: every action the API can ask the checker for.

So far a customer can start a case and upload their documents, which is step 1 of the Flow 2
diagram. Step 2, Confirm document, then looks at each file in the background, so the customer
hears within seconds when it is the wrong one. Reading the documents' facts, the step after it,
comes next. Like the builder, each step has its own folder.
"""

from casefile.api.routes.checker.start_case.models import StartCaseRequest
from casefile.api.routes.checker.upload_document.models import UploadDocumentRequest
from casefile.background import TaskRunner
from casefile.case import Case, DocumentCheck, NewCase, NewDocument, UploadedDocument
from casefile.checker.confirm_document.main import confirm_document
from casefile.checker.receive.main import receive_file
from casefile.errors import AIError, ConflictError, InputError
from casefile.pipeline import Pipeline
from casefile.rules.rule import DocumentType
from casefile.store import file_store
from casefile.store.file_store import upload_path
from casefile.store.repository.case import create_case, get_case
from casefile.store.repository.document import create_document, save_document_check
from casefile.store.repository.pipeline import get_pipeline
from casefile.tracing import log

CHECK_FAILED = DocumentCheck(status="check_failed")


async def start_case(request: StartCaseRequest) -> Case:
    """Start a customer's case on an approved pipeline, once it has a document to ask them for."""
    pipeline = await get_pipeline(request.pipeline_id)
    documents = approved_documents(pipeline)

    customer_groups = known_groups(request.customer_groups, documents)
    ensure_something_to_upload(customer_groups, documents)

    new_case = NewCase(pipeline_id=pipeline.pipeline_id, customer_groups=customer_groups)
    return await create_case(new_case)


async def upload_document(
    case_id: str, request: UploadDocumentRequest, background_tasks: TaskRunner
) -> UploadedDocument:
    """Save a customer's file for one of the documents they need, and start checking it.

    A second file for the same document takes the first one's place. The first is kept.
    """
    # 1. Receive request: the customer must be asked for the document, and the file must be safe.
    case = await get_case(case_id)
    pipeline = await get_pipeline(case.pipeline_id)
    asked_for = documents_of(case, approved_documents(pipeline))
    ensure_asked_for(request.type, case, asked_for)
    received = await receive_file(request.file)

    # The file first: a record must never point to a file that isn't there.
    file_path = upload_path(case_id, received.content_type)
    await file_store.files.save_bytes(file_path, received.content)

    new_document = NewDocument(
        case_id=case_id,
        type=request.type,
        file_name=request.file.filename or request.type,
        file_path=file_path,
        content_type=received.content_type,
        size_bytes=len(received.content),
        page_count=received.page_count,
    )
    document = await create_document(new_document)

    # 2. Confirm document, in the background: it takes a few seconds, and the customer polls.
    background_tasks.add_task(check_document, document, asked_for)
    return document


async def check_document(document: UploadedDocument, asked_for: list[DocumentType]) -> None:
    """Confirm a saved upload, then save what the check says, or that it failed."""
    document_id = document.document_id

    try:
        check = await confirm_document(document, asked_for)
    except AIError as error:
        log.warning("checker.confirm_failed", document_id=document_id, reason=str(error))
        await save_document_check(document_id, CHECK_FAILED)
        return
    except Exception:
        # No caller waits on background work, so this is where its bugs are handled: save that
        # the check failed, so the customer isn't left waiting, then raise so the server logs it.
        await save_document_check(document_id, CHECK_FAILED)
        raise

    await save_document_check(document_id, check)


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


def documents_of(case: Case, documents: list[DocumentType]) -> list[DocumentType]:
    """The documents this case's customer is asked for."""
    return [document for document in documents if is_uploaded_by(document, case.customer_groups)]


def ensure_asked_for(document_type: str, case: Case, asked_for: list[DocumentType]) -> None:
    """Raise InputError unless this customer is asked for the document, by its name."""
    names = [document.name for document in asked_for]

    if document_type not in names:
        message = f"case {case.case_id}: this customer isn't asked for a document {document_type}"
        raise InputError(message)


def is_uploaded_by(document: DocumentType, customer_groups: list[str]) -> bool:
    """A document is for every customer, or only for the group it names."""
    is_for_everyone = document.only_for is None
    return is_for_everyone or document.only_for in customer_groups
