"""Tests for step 4, Check rules: which rules run, and what each one finds."""

from datetime import date

import pytest

from casefile.case import Evidence, Fact, FindingStatus, UploadedDocument
from casefile.checker.check_rules.main import check_rules
from casefile.pipeline import RuleSet
from casefile.rules.registry import Operator
from casefile.rules.rule import DocumentType, Rule
from tests.factories import DOCUMENTS, PASSPORT, UTILITY_BILL, make_rule
from tests.findings import make_fact, make_read_document

TODAY = date(2026, 12, 23)

# What a customer with nothing wrong uploads for DOCUMENTS: every rule make_rule() gives passes.
NAME = make_fact("full_name", "Ahmed Samir Hassan")
GOOD_PASSPORT = make_read_document("passport", NAME, make_fact("expiry_date", "2027-11-30", "date"))
GOOD_BILL = make_read_document("utility_bill", NAME, make_fact("issue_date", "2026-12-01", "date"))
GOOD_PAYSLIP = make_read_document("payslip", make_fact("monthly_salary", "14000", "number"))
GOOD_STATEMENT = make_read_document("bank_statement", make_fact("salary_credit", "13900", "number"))
GOOD_DOCUMENTS = [GOOD_PASSPORT, GOOD_BILL, GOOD_PAYSLIP, GOOD_STATEMENT]

OPERATORS: list[Operator] = [
    "required_document",
    "not_expired",
    "max_age",
    "matches_across",
    "within_tolerance",
    "present",
]


def rule_set_of(*rules: Rule, documents: list[DocumentType] = DOCUMENTS) -> RuleSet:
    """A rule set with these rules, on DOCUMENTS unless the test needs others."""
    return RuleSet(documents=documents, rules=list(rules), unchecked=[])


def documents_with(document_type: str, *facts: Fact) -> list[UploadedDocument]:
    """GOOD_DOCUMENTS, with this one read as having these facts instead."""
    changed = make_read_document(document_type, *facts)
    return [changed if good.type == document_type else good for good in GOOD_DOCUMENTS]


def status_of(rule: Rule, documents: list[UploadedDocument]) -> FindingStatus:
    """The status of the one finding this rule gives."""
    [finding] = check_rules(rule_set_of(rule), DOCUMENTS, documents, TODAY)
    return finding.status


@pytest.mark.parametrize("operator", OPERATORS)
def test_every_check_passes_on_documents_with_nothing_wrong(operator: Operator) -> None:
    assert status_of(make_rule(operator), GOOD_DOCUMENTS) == "pass"


@pytest.mark.parametrize(
    ("operator", "documents"),
    [
        pytest.param("required_document", [GOOD_BILL], id="required_document"),
        pytest.param(
            "not_expired",
            documents_with("passport", make_fact("expiry_date", "2025-11-30", "date")),
            id="not_expired",
        ),
        pytest.param(
            "max_age",
            documents_with("utility_bill", make_fact("issue_date", "2026-01-05", "date")),
            id="max_age",
        ),
        pytest.param(
            "matches_across",
            documents_with("utility_bill", make_fact("full_name", "Omar Khalid Ali")),
            id="matches_across",
        ),
        pytest.param(
            "within_tolerance",
            documents_with("payslip", make_fact("monthly_salary", "20000", "number")),
            id="within_tolerance",
        ),
        pytest.param(
            "present",
            documents_with("passport", make_fact("full_name", None)),
            id="present",
        ),
    ],
)
def test_a_check_that_is_not_met_gets_the_severity_the_admin_approved(
    operator: Operator, documents: list[UploadedDocument]
) -> None:
    fixable = make_rule(operator)
    for_the_admin = fixable.model_copy(update={"severity": "fail"})

    assert status_of(fixable, documents) == "fix"
    assert status_of(for_the_admin, documents) == "fail"


@pytest.mark.parametrize(
    ("operator", "documents"),
    [
        pytest.param(
            "not_expired",
            documents_with("passport", make_fact("expiry_date", None, "date")),
            id="a-date",
        ),
        pytest.param(
            "matches_across", documents_with("passport", make_fact("full_name", None)), id="first"
        ),
        pytest.param(
            "matches_across",
            documents_with("utility_bill", make_fact("full_name", None)),
            id="second",
        ),
    ],
)
def test_a_fact_that_was_not_found_goes_to_the_admin_not_to_a_guess(
    operator: Operator, documents: list[UploadedDocument]
) -> None:
    assert status_of(make_rule(operator), documents) == "review"


def test_a_fact_read_from_a_photo_is_checked_like_any_other() -> None:
    from_photo = Fact(
        name="expiry_date",
        kind="date",
        status="unverified",
        value="2025-11-30",
        page=1,
        quote="30/11/2025",
    )

    assert status_of(make_rule("not_expired"), documents_with("passport", from_photo)) == "fix"


def test_a_finding_shows_the_page_and_words_on_each_document_the_rule_read() -> None:
    [finding] = check_rules(
        rule_set_of(make_rule("matches_across")), DOCUMENTS, GOOD_DOCUMENTS, TODAY
    )

    quote = "Ahmed Samir Hassan"
    assert finding.rule_id == "matches_across_check"
    assert finding.evidence == [
        Evidence(document="passport", document_id="doc_passport", page=1, quote=quote),
        Evidence(document="utility_bill", document_id="doc_utility_bill", page=1, quote=quote),
    ]


def test_a_finding_on_the_document_itself_names_it_with_no_words() -> None:
    [finding] = check_rules(
        rule_set_of(make_rule("required_document")), DOCUMENTS, GOOD_DOCUMENTS, TODAY
    )

    assert finding.evidence == [
        Evidence(document="passport", document_id="doc_passport", page=None, quote=None)
    ]


def test_a_rule_is_skipped_when_the_customer_is_not_asked_for_a_document_it_reads() -> None:
    rules = [
        make_rule("max_age"),
        make_rule("matches_across"),
        make_rule("within_tolerance"),
        make_rule("not_expired"),
    ]

    findings = check_rules(rule_set_of(*rules), [PASSPORT], [GOOD_PASSPORT], TODAY)

    # The other three read the utility bill or the payslip, on their own or to compare.
    assert [finding.rule_id for finding in findings] == ["not_expired_check"]


def test_findings_come_in_the_order_the_rules_are_listed() -> None:
    rules = [make_rule("present"), make_rule("max_age"), make_rule("not_expired")]

    findings = check_rules(
        rule_set_of(*rules), [PASSPORT, UTILITY_BILL], [GOOD_BILL, GOOD_PASSPORT], TODAY
    )

    assert [finding.rule_id for finding in findings] == [
        "present_check",
        "max_age_check",
        "not_expired_check",
    ]
