"""Tests for what each of the customer's actions needs of where their pipeline and case stand."""

from datetime import UTC, datetime

import pytest

from casefile.checker.status_checks import (
    approved_rules,
    ensure_can_replace,
    ensure_every_one_confirmed,
    ensure_everything_fixed,
)
from casefile.errors import ConflictError
from casefile.pipeline import Pipeline, PipelineStatus
from tests.factories import PASSPORT, UTILITY_BILL, make_rule_set
from tests.findings import make_case, make_evidence, make_finding, make_read_document

UPLOADED_PASSPORT = make_read_document("passport")
UPLOADED_BILL = make_read_document("utility_bill")
EXPIRED = make_finding("fix", make_evidence(UPLOADED_PASSPORT))


def make_pipeline(status: PipelineStatus) -> Pipeline:
    """A pipeline at this status, with rules, so only its status can refuse."""
    return Pipeline(
        pipeline_id="pip_specimen",
        country="SA",
        customer="individual",
        product="investment account",
        instruction="Onboard Saudi investors with identity checks.",
        created_at=datetime(2026, 12, 20, tzinfo=UTC),
        status=status,
        error_code=None,
        research=None,
        rule_set=make_rule_set(),
        approved_at=None,
    )


def test_an_approved_pipeline_gives_its_rules() -> None:
    assert approved_rules(make_pipeline("approved")) == make_rule_set()


def test_a_draft_the_admin_can_still_change_gives_none() -> None:
    with pytest.raises(ConflictError, match="isn't approved"):
        approved_rules(make_pipeline("draft"))


def test_a_file_can_be_replaced_only_where_there_is_something_to_fix() -> None:
    case = make_case("needs_fix", [UPLOADED_PASSPORT, UPLOADED_BILL], [EXPIRED])

    ensure_can_replace(case, "passport")
    with pytest.raises(ConflictError, match="utility_bill was submitted"):
        ensure_can_replace(case, "utility_bill")


def test_every_document_asked_for_must_be_confirmed() -> None:
    unreadable = UPLOADED_BILL.model_copy(update={"status": "unreadable"})
    asked_for = [PASSPORT, UTILITY_BILL]

    ensure_every_one_confirmed(
        make_case("collecting", [UPLOADED_PASSPORT, UPLOADED_BILL], []), asked_for
    )
    with pytest.raises(ConflictError, match="not confirmed yet: utility_bill"):
        ensure_every_one_confirmed(
            make_case("collecting", [UPLOADED_PASSPORT, unreadable], []), asked_for
        )


def test_everything_to_fix_must_be_replaced() -> None:
    replaced = UPLOADED_PASSPORT.model_copy(update={"document_id": "doc_new"})

    ensure_everything_fixed(make_case("needs_fix", [replaced], [EXPIRED]))
    with pytest.raises(ConflictError, match="not fixed yet: not_expired_check"):
        ensure_everything_fixed(make_case("needs_fix", [UPLOADED_PASSPORT], [EXPIRED]))
