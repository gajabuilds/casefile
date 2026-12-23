"""The checker's entry points: every action the API can ask the checker for.

A customer starts a case and uploads their documents, which is step 1 of the Flow 2 diagram.
Step 2, Confirm document, looks at each file in the background, so the customer hears within
seconds when it is the wrong one. Once every document is confirmed they submit them. Step 3,
Extract facts, reads what the rules need from each, and step 4, Check rules, compares that with
the approved rules. The admin then decides: no step approves or rejects anyone. Like the
builder, each step has its own folder.
"""

import asyncio
from collections import Counter
from datetime import UTC, datetime

from casefile.api.routes.checker.decide_case.models import DecideCaseRequest
from casefile.api.routes.checker.start_case.models import StartCaseRequest
from casefile.api.routes.checker.upload_document.models import UploadDocumentRequest
from casefile.background import TaskRunner
from casefile.case import (
    Case,
    CaseStatus,
    Decision,
    DocumentCheck,
    Finding,
    NewCase,
    NewDocument,
    UploadedDocument,
)
from casefile.checker.check_rules.main import check_rules
from casefile.checker.confirm_document.main import confirm_document
from casefile.checker.extract_facts.main import extract_facts
from casefile.checker.receive.main import receive_file
from casefile.checker.status_checks import (
    approved_rules,
    ensure_can_replace,
    ensure_every_one_confirmed,
    ensure_everything_fixed,
)
from casefile.errors import AIError, ErrorCode, InputError
from casefile.pipeline import RuleSet
from casefile.rules.rule import DocumentType
from casefile.store import file_store
from casefile.store.file_store import upload_path
from casefile.store.repository.case import (
    create_case,
    finish_check,
    get_case,
    mark_checking,
    return_check_failure,
    save_decision,
)
from casefile.store.repository.document import create_document, save_document_check, save_facts
from casefile.store.repository.pipeline import get_pipeline
from casefile.tracing import log

CHECK_FAILED = DocumentCheck(status="check_failed")


async def start_case(request: StartCaseRequest) -> Case:
    """Start a customer's case on an approved pipeline, once it has a document to ask them for."""
    pipeline = await get_pipeline(request.pipeline_id)
    documents = approved_rules(pipeline).documents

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
    asked_for = documents_of(case, approved_rules(pipeline).documents)
    ensure_asked_for(request.type, case, asked_for)
    ensure_can_replace(case, request.type)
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


async def start_checks(case_id: str, background_tasks: TaskRunner) -> Case:
    """The customer submits their documents: check them, in the background.

    Every one must be confirmed, and what the last check asked to fix replaced. No file can be
    replaced while the check runs, so what is checked is what they submitted.
    """
    case = await get_case(case_id)
    pipeline = await get_pipeline(case.pipeline_id)
    rule_set = approved_rules(pipeline)
    ensure_every_one_confirmed(case, documents_of(case, rule_set.documents))
    ensure_everything_fixed(case)
    submitted = await mark_checking(case_id)

    background_tasks.add_task(check_case, submitted, rule_set)
    return submitted


async def check_case(case: Case, rule_set: RuleSet) -> None:
    """Check a submitted case, or hand it back to the customer to submit again."""
    asked_for = documents_of(case, rule_set.documents)

    try:
        # 3. Extract facts: one model call per document, all at once.
        await read_documents(case, asked_for)
        # 4. Check rules: plain code, on the facts just saved.
        await check_facts(case.case_id, rule_set, asked_for)
    except AIError as error:
        log.warning("checker.extract_failed", case_id=case.case_id, reason=str(error))
        await return_check_failure(case.case_id, ErrorCode.AI_UNAVAILABLE)
        return
    except Exception:
        # As in check_document: hand the documents back, then raise so the server logs the bug.
        await return_check_failure(case.case_id, ErrorCode.ENGINE_ERROR)
        raise


async def read_documents(case: Case, asked_for: list[DocumentType]) -> None:
    """Read and save each document's facts. One read before a check stopped isn't read again."""
    types_by_name = {document_type.name: document_type for document_type in asked_for}
    unread = [document for document in case.documents if document.facts is None]
    reads = [read_document(document, types_by_name[document.type]) for document in unread]
    await asyncio.gather(*reads)


async def read_document(document: UploadedDocument, document_type: DocumentType) -> None:
    """Read one document's facts, and save them."""
    facts = await extract_facts(document, document_type)
    await save_facts(document.document_id, facts)


async def check_facts(case_id: str, rule_set: RuleSet, asked_for: list[DocumentType]) -> None:
    """Check the rules on what was read, then save the findings and where the case goes next."""
    case = await get_case(case_id)
    today = datetime.now(UTC).date()
    findings = check_rules(rule_set, asked_for, case.documents, today)

    await finish_check(case_id, findings, next_status(findings))

    # Only counts: a finding's message holds the customer's data.
    counts = Counter(finding.status for finding in findings)
    log.info("checker.rules_done", case_id=case_id, **counts)


def next_status(findings: list[Finding]) -> CaseStatus:
    """What the customer can fix goes back to them first. Everything else is for the admin."""
    has_a_fix = any(finding.status == "fix" for finding in findings)
    return "needs_fix" if has_a_fix else "in_review"


async def decide_case(case_id: str, request: DecideCaseRequest) -> Decision:
    """The admin approves or rejects a case that waits for them, with why. It is final."""
    case = await get_case(case_id)
    decision = await save_decision(case.case_id, request.outcome, request.reason)

    # Never the reason: the admin may name the customer in it.
    log.info("checker.case_decided", case_id=case_id, outcome=decision.outcome)
    return decision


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
