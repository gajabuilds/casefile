"""The rule schema: one check drafted from a requirement, and the documents the checks read.

A rule is data: the AI drafts it, and an admin approves it. Its check is code, and
rules/registry.py lists what each check reads. problems_with() says why a rule can't run on the
documents it names, so a rule with an unknown document, fact or value is never saved.
without_repeats() keeps one of the rules that run the same check on the same facts.
"""

from typing import Literal

from pydantic import BaseModel, ConfigDict, Field
from pydantic.alias_generators import to_camel

from casefile.rules.registry import OPERATORS, FactKind, Operator, OperatorNeeds

# fix: the customer can fix it, such as by uploading a newer bill.
# fail: the admin must look, such as a name that differs from one document to the next.
Severity = Literal["fix", "fail"]

# A date can't be less than a day old, and a tolerance is a share of the number, under all of it.
MIN_AGE_DAYS = 1
MAX_TOLERANCE_PERCENT = 100

# The API sends these inside a pipeline, as camelCase JSON: maxAgeDays. The database keeps
# Python's names, so each reads back by either.
RULE_CONFIG = ConfigDict(
    frozen=True,
    extra="forbid",
    alias_generator=to_camel,
    populate_by_name=True,
)


class DocumentFact(BaseModel):
    """One fact a check reads on a document: its name, and what it holds."""

    model_config = RULE_CONFIG

    name: str = Field(description="snake_case, such as issue_date or full_name.")
    kind: FactKind = Field(description="date, number or text.")


class DocumentType(BaseModel):
    """A kind of document the customer uploads, who uploads it, and the facts the checks read.

    A rule runs only on the customers who upload every document it reads, so a Saudi citizen isn't
    failed for having no residence permit.
    """

    model_config = RULE_CONFIG

    name: str = Field(description="snake_case, such as passport or utility_bill.")
    description: str = Field(description="At most 10 words the customer reads: what it is.")
    # None by default, as the rules drafted before it was asked for don't have it.
    only_for: str | None = Field(
        default=None,
        description="Which customers upload it, in at most 6 words, such as Saudi citizens. "
        "Null when every customer uploads it.",
    )
    facts: list[DocumentFact]


class RuleSource(BaseModel):
    """The requirement a rule checks: its area, its plain words, and the saved page's words."""

    model_config = RULE_CONFIG

    area: str
    requirement: str
    quote: str
    url: str


class Rule(BaseModel):
    """One check on a customer's documents, built from a check in rules/registry.py."""

    model_config = RULE_CONFIG

    rule_id: str
    # What the check makes sure of, in a short line the admin reads.
    description: str
    operator: Operator
    # The document it reads, by its name in the rule set's documents.
    document: str
    # The fact it reads on that document. None for required_document, which reads the document.
    fact: str | None
    # matches_across and within_tolerance only: the fact it compares with, on another document.
    compare_document: str | None
    compare_fact: str | None
    # max_age only: how many days old the date may be.
    max_age_days: int | None
    # within_tolerance only: how far apart the two numbers may be, in percent.
    tolerance_percent: float | None
    severity: Severity
    source: RuleSource


def problems_with(rule: Rule, documents: list[DocumentType]) -> list[str]:
    """Why the rule can't run on the documents listed: words the model can fix. Empty if it can."""
    documents_by_name: dict[str, DocumentType] = {}
    for document in documents:
        # A document listed twice is read as first listed, as step 6 keeps it.
        documents_by_name.setdefault(document.name, document)

    needs = OPERATORS[rule.operator]

    checks = [
        fact_problem(rule, needs, documents_by_name),
        comparison_problem(rule, needs, documents_by_name),
        value_problem(rule, needs),
    ]
    return [problem for problem in checks if problem is not None]


def fact_problem(
    rule: Rule, needs: OperatorNeeds, documents_by_name: dict[str, DocumentType]
) -> str | None:
    """A check reads a listed document, and the fact of the kind it needs on it, or no fact."""
    document = documents_by_name.get(rule.document)
    if document is None:
        return f"document {rule.document} is not listed in documents"

    reads_the_document = needs.fact_kinds == []
    if reads_the_document and rule.fact is not None:
        return f"{rule.operator} reads no fact, so fact is null"

    if reads_the_document:
        return None

    return listed_fact_problem(rule.operator, document, rule.fact, needs.fact_kinds)


def listed_fact_problem(
    operator: Operator, document: DocumentType, fact_name: str | None, kinds: list[FactKind]
) -> str | None:
    """The fact is listed on the document, and holds one of the kinds the check reads."""
    fact = fact_named(document, fact_name)
    if fact is None:
        return f"{operator} needs a fact listed on {document.name}, and {fact_name} isn't"

    is_right_kind = fact.kind in kinds
    if is_right_kind:
        return None

    allowed = " or ".join(kinds)
    return f"{operator} needs a {allowed} fact, and {document.name}.{fact.name} is {fact.kind}"


def fact_named(document: DocumentType, name: str | None) -> DocumentFact | None:
    """The document's fact with this name, or None when it lists none."""
    for fact in document.facts:
        if fact.name == name:
            return fact

    return None


def comparison_problem(
    rule: Rule, needs: OperatorNeeds, documents_by_name: dict[str, DocumentType]
) -> str | None:
    """A check that compares names a second fact; any other check names none."""
    if needs.is_compared:
        return compared_fact_problem(rule, needs, documents_by_name)

    names_a_comparison = rule.compare_document is not None or rule.compare_fact is not None
    if names_a_comparison:
        return f"{rule.operator} compares nothing, so compare_document and compare_fact are null"

    return None


def compared_fact_problem(
    rule: Rule, needs: OperatorNeeds, documents_by_name: dict[str, DocumentType]
) -> str | None:
    """The second fact is on another listed document, and holds the same kind as the first."""
    if rule.compare_document is None:
        return f"{rule.operator} needs compare_document"

    if rule.compare_document == rule.document:
        return f"{rule.operator} compares two documents, so compare_document isn't {rule.document}"

    other = documents_by_name.get(rule.compare_document)
    if other is None:
        return f"document {rule.compare_document} is not listed in documents"

    # A date compared with a name could never match: the second fact holds what the first does.
    first = first_fact(rule, documents_by_name)
    kinds: list[FactKind] = needs.fact_kinds if first is None else [first.kind]
    return listed_fact_problem(rule.operator, other, rule.compare_fact, kinds)


def first_fact(rule: Rule, documents_by_name: dict[str, DocumentType]) -> DocumentFact | None:
    """The fact the rule reads on its own document, or None when it isn't listed there."""
    document = documents_by_name.get(rule.document)
    if document is None:
        return None

    return fact_named(document, rule.fact)


def value_problem(rule: Rule, needs: OperatorNeeds) -> str | None:
    """A check takes its own value and no other: max_age_days for max_age, and so on."""
    values = {"max_age_days": rule.max_age_days, "tolerance_percent": rule.tolerance_percent}

    for name, value in values.items():
        is_taken = needs.value == name
        if is_taken and value is None:
            return f"{rule.operator} needs {name}"
        if value is not None and not is_taken:
            return f"{rule.operator} takes no {name}, so it is null"

    return range_problem(rule)


def range_problem(rule: Rule) -> str | None:
    """A date's age is at least a day, and a tolerance is a share between 0 and 100 percent."""
    days = rule.max_age_days
    is_age_too_small = days is not None and days < MIN_AGE_DAYS
    if is_age_too_small:
        return f"max_age_days is at least {MIN_AGE_DAYS}, and it is {days}"

    percent = rule.tolerance_percent
    is_percent_outside = percent is not None and not 0 < percent < MAX_TOLERANCE_PERCENT
    if is_percent_outside:
        return f"tolerance_percent is between 0 and {MAX_TOLERANCE_PERCENT}, and it is {percent}"

    return None


def without_repeats(rules: list[Rule]) -> list[Rule]:
    """The rules with the first kept of any that run the same check on the same facts."""
    kept: list[Rule] = []

    for rule in rules:
        is_repeat = any(runs_the_same_check(earlier, rule) for earlier in kept)
        if not is_repeat:
            kept.append(rule)

    return kept


def runs_the_same_check(first: Rule, second: Rule) -> bool:
    """Whether two rules always give the same result: the same check, facts and value."""
    is_same_check = first.operator == second.operator
    is_same_fact = (first.document, first.fact) == (second.document, second.fact)
    is_same_comparison = (first.compare_document, first.compare_fact) == (
        second.compare_document,
        second.compare_fact,
    )
    is_same_value = (first.max_age_days, first.tolerance_percent) == (
        second.max_age_days,
        second.tolerance_percent,
    )
    return is_same_check and is_same_fact and is_same_comparison and is_same_value
