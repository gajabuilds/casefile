"""Pipelines saved in the test database for a case to start on, and a case started on one."""

from casefile.case import Case, NewCase
from casefile.pipeline import NewPipeline, Pipeline, RuleSet
from casefile.rules.rule import DocumentType
from casefile.store.repository.case import create_case
from casefile.store.repository.pipeline import create_pipeline, mark_approved, save_draft
from tests.factories import PASSPORT, make_rule_set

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


async def save_drafted_pipeline(documents: list[DocumentType]) -> Pipeline:
    """A pipeline that asks for these documents, its rules waiting for the admin's approval."""
    rule_set = RuleSet(documents=documents, rules=make_rule_set().rules, unchecked=[])
    pipeline = await create_pipeline(NEW_PIPELINE)
    await save_draft(pipeline.pipeline_id, rule_set)
    return pipeline


async def save_approved_pipeline(documents: list[DocumentType]) -> Pipeline:
    """A pipeline that asks for these documents, approved, so customers can start on it."""
    drafted = await save_drafted_pipeline(documents)
    return await mark_approved(drafted.pipeline_id)


async def save_case(*customer_groups: str) -> Case:
    """A case of a customer in these groups, on a pipeline that asks for GROUPED_DOCUMENTS."""
    pipeline = await save_approved_pipeline(GROUPED_DOCUMENTS)
    new_case = NewCase(pipeline_id=pipeline.pipeline_id, customer_groups=list(customer_groups))
    return await create_case(new_case)
