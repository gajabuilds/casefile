"""Tests for the case repository: saving a case, reading it back, and moving it along."""

import pytest

from casefile.case import NewCase
from casefile.errors import ConflictError, ErrorCode, NotFoundError
from casefile.store.repository.case import (
    create_case,
    finish_check,
    get_case,
    get_cases,
    mark_checking,
    return_check_failure,
    save_decision,
    stop_unfinished_cases,
)
from tests.findings import make_evidence, make_finding
from tests.saved_pipelines import (
    GROUPED_DOCUMENTS,
    save_approved_pipeline,
    save_case,
    save_case_in_review,
    save_confirmed_document,
)

pytestmark = pytest.mark.usefixtures("test_database")


async def test_create_case_returns_a_case_collecting_documents_when_saved() -> None:
    pipeline = await save_approved_pipeline(GROUPED_DOCUMENTS)

    case = await create_case(NewCase(pipeline_id=pipeline.pipeline_id, customer_groups=[]))

    assert case.case_id.startswith("case_")
    assert case.status == "collecting"


async def test_get_case_returns_the_case_as_it_was_created() -> None:
    pipeline = await save_approved_pipeline(GROUPED_DOCUMENTS)
    new_case = NewCase(pipeline_id=pipeline.pipeline_id, customer_groups=["Foreign residents"])
    created = await create_case(new_case)

    fetched = await get_case(created.case_id)

    assert fetched == created


async def test_get_case_raises_when_no_case_has_the_id() -> None:
    with pytest.raises(NotFoundError, match="case_missing"):
        await get_case("case_missing")


async def test_mark_checking_returns_the_case_as_submitted() -> None:
    case = await save_case()

    submitted = await mark_checking(case.case_id)

    assert submitted == case.model_copy(update={"status": "checking"})
    assert await get_case(case.case_id) == submitted


async def test_mark_checking_refuses_a_case_that_was_already_submitted() -> None:
    case = await save_case()
    await mark_checking(case.case_id)

    with pytest.raises(ConflictError, match="already submitted"):
        await mark_checking(case.case_id)


async def test_a_check_that_failed_can_be_submitted_again_and_clears_why() -> None:
    case = await save_case()
    await mark_checking(case.case_id)
    await return_check_failure(case.case_id, ErrorCode.AI_UNAVAILABLE)
    failed = await get_case(case.case_id)

    submitted = await mark_checking(case.case_id)

    assert (failed.status, failed.error_code) == ("collecting", ErrorCode.AI_UNAVAILABLE)
    assert (submitted.status, submitted.error_code) == ("checking", None)


async def test_finish_check_saves_the_findings_and_where_the_case_goes_next() -> None:
    case = await save_case()
    evidence = make_evidence(await save_confirmed_document(case.case_id, "passport"))
    findings = [
        make_finding("pass", evidence, rule_id="z_first_rule"),
        make_finding("fix", evidence, rule_id="a_second_rule"),
    ]
    await mark_checking(case.case_id)

    await finish_check(case.case_id, findings, "needs_fix")

    checked = await get_case(case.case_id)
    assert checked.status == "needs_fix"
    assert checked.findings == findings


async def test_a_case_shows_only_the_findings_of_its_last_check() -> None:
    case = await save_case()
    evidence = make_evidence(await save_confirmed_document(case.case_id, "passport"))
    await finish_check(case.case_id, [make_finding("fix", evidence)], "needs_fix")
    passed = make_finding("pass", evidence)

    submitted = await mark_checking(case.case_id)
    await finish_check(case.case_id, [passed], "in_review")

    assert submitted.status == "checking"
    assert (await get_case(case.case_id)).findings == [passed]


async def test_each_case_has_its_own_findings() -> None:
    checked = await save_case()
    other = await save_case()
    evidence = make_evidence(await save_confirmed_document(checked.case_id, "passport"))

    await finish_check(checked.case_id, [make_finding("fix", evidence)], "needs_fix")

    assert (await get_case(other.case_id)).findings == []


async def test_get_cases_lists_every_case_newest_first_with_what_it_is_for() -> None:
    older = await save_case("Foreign residents")
    newer = await save_case_in_review()

    listed = await get_cases()

    assert [case.case_id for case in listed] == [newer.case_id, older.case_id]
    assert [case.status for case in listed] == ["in_review", "collecting"]
    assert (listed[1].country, listed[1].product) == ("SA", "investment account")
    assert listed[1].customer_groups == ["Foreign residents"]


async def test_get_cases_is_empty_before_the_first_customer() -> None:
    assert await get_cases() == []


async def test_save_decision_closes_the_case_with_the_outcome_and_why() -> None:
    case = await save_case_in_review()

    decision = await save_decision(case.case_id, "rejected", "The names differ.")

    decided = await get_case(case.case_id)
    assert (decision.outcome, decision.reason) == ("rejected", "The names differ.")
    assert decided.status == "rejected"
    assert decided.decision == decision


async def test_a_case_is_decided_only_once() -> None:
    case = await save_case_in_review()
    first = await save_decision(case.case_id, "approved", "Everything matches.")

    with pytest.raises(ConflictError, match="isn't waiting for a decision"):
        await save_decision(case.case_id, "rejected", "Changed my mind.")

    decided = await get_case(case.case_id)
    assert (decided.status, decided.decision) == ("approved", first)


async def test_a_case_the_customer_still_works_on_is_not_decided() -> None:
    case = await save_case()

    with pytest.raises(ConflictError, match="isn't waiting for a decision"):
        await save_decision(case.case_id, "approved", "Everything matches.")

    assert (await get_case(case.case_id)).status == "collecting"


async def test_stop_unfinished_cases_hands_back_only_those_being_checked() -> None:
    checking = await save_case()
    reviewed = await save_case()
    await mark_checking(checking.case_id)
    await mark_checking(reviewed.case_id)
    await finish_check(reviewed.case_id, [], "in_review")

    await stop_unfinished_cases()

    stopped = await get_case(checking.case_id)
    assert (stopped.status, stopped.error_code) == ("collecting", ErrorCode.INTERRUPTED)
    assert (await get_case(reviewed.case_id)).status == "in_review"
