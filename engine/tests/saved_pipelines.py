"""A pipeline saved in the test database at the point a case can start on it."""

from casefile.pipeline import NewPipeline, Pipeline, RuleSet
from casefile.rules.rule import DocumentType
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
