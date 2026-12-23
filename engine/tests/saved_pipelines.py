"""Pipelines saved in the test database for a case to start on, and a case with its uploads."""

from casefile.case import Case, DocumentCheck, Finding, NewCase, UploadedDocument
from casefile.pipeline import NewPipeline, Pipeline, RuleSet
from casefile.rules.rule import DocumentType, Rule
from casefile.store import file_store
from casefile.store.repository.case import create_case, finish_check
from casefile.store.repository.document import create_document, save_document_check
from casefile.store.repository.pipeline import create_pipeline, mark_approved, save_draft
from tests.factories import PASSPORT, make_rule_set
from tests.uploads import PNG, make_new_document

NEW_PIPELINE = NewPipeline(
    country="SA",
    customer="individual",
    product="investment account",
    instruction="Onboard Saudi investors with identity checks.",
)

# For every customer, for foreign residents, and for employees, in that order.
IQAMA = DocumentType(
    name="iqama", description="Your residence permit.", only_for="Foreign residents", facts=[]
)
SALARY_LETTER = DocumentType(
    name="salary_letter", description="Your salary letter.", only_for="Employees", facts=[]
)
GROUPED_DOCUMENTS = [PASSPORT, IQAMA, SALARY_LETTER]


async def save_drafted_pipeline(documents: list[DocumentType], *rules: Rule) -> Pipeline:
    """A pipeline that asks for these documents, its rules waiting for the admin's approval.

    Without rules of its own, it has make_rule_set()'s, which only asks for a passport.
    """
    pipeline_rules = list(rules) or make_rule_set().rules
    rule_set = RuleSet(documents=documents, rules=pipeline_rules, unchecked=[])
    pipeline = await create_pipeline(NEW_PIPELINE)
    await save_draft(pipeline.pipeline_id, rule_set)
    return pipeline


async def save_approved_pipeline(documents: list[DocumentType], *rules: Rule) -> Pipeline:
    """A pipeline that asks for these documents, approved, so customers can start on it."""
    drafted = await save_drafted_pipeline(documents, *rules)
    return await mark_approved(drafted.pipeline_id)


async def save_case(*customer_groups: str) -> Case:
    """A case of a customer in these groups, on a pipeline that asks for GROUPED_DOCUMENTS."""
    pipeline = await save_approved_pipeline(GROUPED_DOCUMENTS)
    new_case = NewCase(pipeline_id=pipeline.pipeline_id, customer_groups=list(customer_groups))
    return await create_case(new_case)


async def save_case_in_review(*findings: Finding) -> Case:
    """A checked case with these findings, waiting for the admin's decision."""
    case = await save_case()
    await finish_check(case.case_id, findings, "in_review")
    return case


async def save_confirmed_document(case_id: str, document_type: str) -> UploadedDocument:
    """A photo the customer uploaded for this document, saved and confirmed."""
    new_document = make_new_document(case_id, document_type)
    photo = new_document.model_copy(
        update={"content_type": "image/png", "file_path": f"uploads/{case_id}/{document_type}.png"}
    )
    await file_store.files.save_bytes(photo.file_path, PNG)

    document = await create_document(photo)
    confirmed = DocumentCheck(status="confirmed")
    await save_document_check(document.document_id, confirmed)
    return document.model_copy(update=confirmed.model_dump())
