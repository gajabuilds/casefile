"""Step 4, Check rules: compare the facts read from a customer's documents with the approved rules.

Plain code, no AI: the same documents always give the same findings, and no rule is skipped. Each
check is a pure function in rules/, and this step hands it what it reads. A rule gives one finding:
- pass: the documents do what the rule asks.
- fix or fail: they don't. The rule's severity says which, as the admin approved it.
- review: a fact the check compares wasn't found, so the admin decides, not a guess.
"""

from datetime import date
from decimal import Decimal

from pydantic import BaseModel, ConfigDict

from casefile.case import Evidence, Fact, Finding, FindingStatus, UploadedDocument
from casefile.checker.check_rules.message import describe_finding
from casefile.pipeline import RuleSet
from casefile.rules.matches_across import is_match
from casefile.rules.max_age import is_within_max_age
from casefile.rules.not_expired import is_not_expired
from casefile.rules.present import is_present
from casefile.rules.registry import OPERATORS, FactKind
from casefile.rules.required_document import is_uploaded
from casefile.rules.rule import DocumentType, Rule
from casefile.rules.within_tolerance import is_within_tolerance

# The newest upload of each document, by its name in the rule set.
Uploads = dict[str, UploadedDocument]


class FoundValue(BaseModel):
    """What a document says for a fact a rule reads."""

    model_config = ConfigDict(frozen=True, extra="forbid")

    kind: FactKind
    value: str


def check_rules(
    rule_set: RuleSet,
    asked_for: list[DocumentType],
    documents: list[UploadedDocument],
    today: date,
) -> list[Finding]:
    """One finding for each rule that is for this customer, in the order the rules are listed."""
    asked_names = [document_type.name for document_type in asked_for]
    uploads = {document.type: document for document in documents}
    findings: list[Finding] = []

    for rule in rule_set.rules:
        if is_for_customer(rule, asked_names):
            findings.append(check_rule(rule, uploads, today))

    return findings


def is_for_customer(rule: Rule, asked_names: list[str]) -> bool:
    """Whether the customer is asked for every document the rule reads.

    A foreign resident has no national ID, so a rule that compares with one isn't run on them.
    """
    documents = [rule.document]
    if rule.compare_document is not None:
        documents.append(rule.compare_document)

    return all(document in asked_names for document in documents)


def check_rule(rule: Rule, uploads: Uploads, today: date) -> Finding:
    """Run one rule's check, and keep what it says with the words it read."""
    first = find_value(uploads, rule.document, rule.fact)
    second = find_value(uploads, rule.compare_document, rule.compare_fact)

    is_met = run_check(rule, uploads, (first, second), today)
    status = status_of(rule, is_met)

    return Finding(
        rule_id=rule.rule_id,
        status=status,
        message=describe_finding(rule, status, None if first is None else first.value),
        evidence=evidence_for(rule, uploads),
    )


def run_check(
    rule: Rule,
    uploads: Uploads,
    values: tuple[FoundValue | None, FoundValue | None],
    today: date,
) -> bool | None:
    """Whether the documents do what the rule asks. None when a value it needs wasn't found."""
    first, second = values

    if rule.operator == "required_document":
        return is_uploaded(rule.document, list(uploads))

    if rule.operator == "present":
        return is_present(None if first is None else first.value)

    if first is None:
        return None

    if not OPERATORS[rule.operator].is_compared:
        return is_date_accepted(rule, date.fromisoformat(first.value), today)

    return None if second is None else is_same_or_close(rule, first, second)


def is_date_accepted(rule: Rule, day: date, today: date) -> bool:
    """The two checks on a date: max_age, which has a number of days, or not_expired."""
    if rule.max_age_days is not None:
        return is_within_max_age(day, rule.max_age_days, today)

    return is_not_expired(day, today)


def is_same_or_close(rule: Rule, first: FoundValue, second: FoundValue) -> bool:
    """The two checks on two values: within_tolerance, which has a percent, or matches_across."""
    if rule.tolerance_percent is not None:
        return is_within_tolerance(
            Decimal(first.value),
            Decimal(second.value),
            rule.tolerance_percent,
        )

    return is_match(first.value, second.value, first.kind)


def status_of(rule: Rule, is_met: bool | None) -> FindingStatus:
    """The finding's status: a rule that isn't met gets the severity the admin approved."""
    if is_met is None:
        return "review"

    return "pass" if is_met else rule.severity


def find_value(uploads: Uploads, document: str | None, fact_name: str | None) -> FoundValue | None:
    """What the document says for the fact, or None when it doesn't show it."""
    if document not in uploads:
        return None

    fact = fact_named(uploads[document], fact_name)
    if fact is None or fact.value is None:
        return None

    return FoundValue(kind=fact.kind, value=fact.value)


def fact_named(upload: UploadedDocument, name: str | None) -> Fact | None:
    """The upload's fact with this name, as it was read, or None when the rule reads no fact."""
    for fact in upload.facts or []:
        if fact.name == name:
            return fact

    return None


def evidence_for(rule: Rule, uploads: Uploads) -> list[Evidence]:
    """Each upload the rule read, with the page and words of its fact."""
    read = [(rule.document, rule.fact), (rule.compare_document, rule.compare_fact)]
    evidence: list[Evidence] = []

    for document, fact_name in read:
        if document in uploads:
            evidence.append(to_evidence(uploads[document], fact_name))

    return evidence


def to_evidence(upload: UploadedDocument, fact_name: str | None) -> Evidence:
    """The upload, with the page and words of this fact when they were found."""
    fact = fact_named(upload, fact_name)

    return Evidence(
        document=upload.type,
        document_id=upload.document_id,
        page=None if fact is None else fact.page,
        quote=None if fact is None else fact.quote,
    )
