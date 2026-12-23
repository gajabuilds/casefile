"""Tests for what a customer can still do on their case: what to fix, and which files to replace."""

import pytest

from casefile.case import CaseStatus, can_replace, findings_to_fix
from tests.findings import make_case, make_evidence, make_finding, make_read_document

PASSPORT = make_read_document("passport")
BILL = make_read_document("utility_bill")
NEW_PASSPORT = PASSPORT.model_copy(update={"document_id": "doc_new_passport"})

EXPIRED = make_finding("fix", make_evidence(PASSPORT))
NAMES_DIFFER = make_finding("fix", make_evidence(PASSPORT), make_evidence(BILL))


def test_the_customer_fixes_only_what_is_theirs_to_fix() -> None:
    for_the_admin = make_finding("fail", make_evidence(PASSPORT))
    unclear = make_finding("review", make_evidence(PASSPORT))
    passed = make_finding("pass", make_evidence(PASSPORT))

    case = make_case("needs_fix", [PASSPORT, BILL], [for_the_admin, unclear, EXPIRED, passed])

    assert findings_to_fix(case) == [EXPIRED]


def test_a_finding_is_settled_once_its_document_is_replaced() -> None:
    case = make_case("needs_fix", [NEW_PASSPORT, BILL], [EXPIRED])

    assert findings_to_fix(case) == []


def test_replacing_either_document_settles_a_finding_that_compares_them() -> None:
    case = make_case("needs_fix", [NEW_PASSPORT, BILL], [NAMES_DIFFER])

    assert findings_to_fix(case) == []


def test_any_document_can_be_replaced_until_the_customer_submits() -> None:
    case = make_case("collecting", [PASSPORT, BILL], [])

    assert can_replace(case, "passport")
    assert can_replace(case, "utility_bill")


def test_only_a_document_with_something_to_fix_can_be_replaced_after_a_check() -> None:
    case = make_case("needs_fix", [PASSPORT, BILL], [EXPIRED])

    assert can_replace(case, "passport")
    assert not can_replace(case, "utility_bill")


def test_a_replaced_document_can_be_replaced_again_until_the_next_submit() -> None:
    case = make_case("needs_fix", [NEW_PASSPORT, BILL], [EXPIRED])

    assert can_replace(case, "passport")


@pytest.mark.parametrize("status", ["checking", "in_review"])
def test_nothing_can_be_replaced_while_a_case_is_checked_or_reviewed(status: CaseStatus) -> None:
    case = make_case(status, [PASSPORT], [EXPIRED])

    assert not can_replace(case, "passport")
