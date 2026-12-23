"""Tests for the checker's entry points: a customer starts a case."""

import pytest

from casefile.api.routes.checker.start_case.models import StartCaseRequest
from casefile.checker.main import start_case
from casefile.errors import ConflictError, InputError, NotFoundError
from casefile.store.repository.case import get_case
from tests.factories import PASSPORT
from tests.saved_pipelines import (
    GROUPED_DOCUMENTS,
    IQAMA,
    SALARY_LETTER,
    save_approved_pipeline,
    save_drafted_pipeline,
)

pytestmark = pytest.mark.usefixtures("test_database")


async def test_start_case_saves_a_case_collecting_documents_for_the_groups_chosen() -> None:
    pipeline = await save_approved_pipeline(GROUPED_DOCUMENTS)

    case = await start_case(make_request(pipeline.pipeline_id, "Employees", "Foreign residents"))

    assert case.status == "collecting"
    assert case.pipeline_id == pipeline.pipeline_id
    assert case.customer_groups == ["Employees", "Foreign residents"]
    assert await get_case(case.case_id) == case


async def test_start_case_needs_no_group_when_a_document_is_for_every_customer() -> None:
    pipeline = await save_approved_pipeline(GROUPED_DOCUMENTS)

    case = await start_case(make_request(pipeline.pipeline_id))

    assert case.customer_groups == []


async def test_start_case_keeps_a_group_once_when_it_is_chosen_twice() -> None:
    pipeline = await save_approved_pipeline(GROUPED_DOCUMENTS)

    case = await start_case(make_request(pipeline.pipeline_id, "Employees", "Employees"))

    assert case.customer_groups == ["Employees"]


async def test_start_case_gives_each_customer_their_own_case() -> None:
    pipeline = await save_approved_pipeline([PASSPORT])

    first = await start_case(make_request(pipeline.pipeline_id))
    second = await start_case(make_request(pipeline.pipeline_id))

    assert first.case_id != second.case_id


async def test_start_case_refuses_a_group_no_document_is_for() -> None:
    pipeline = await save_approved_pipeline(GROUPED_DOCUMENTS)

    with pytest.raises(InputError, match="no customers called Tourists"):
        await start_case(make_request(pipeline.pipeline_id, "Employees", "Tourists"))


async def test_start_case_refuses_a_customer_no_document_is_for() -> None:
    pipeline = await save_approved_pipeline([IQAMA, SALARY_LETTER])

    with pytest.raises(InputError, match="no document is for this customer"):
        await start_case(make_request(pipeline.pipeline_id))


async def test_start_case_refuses_a_pipeline_the_admin_has_not_approved() -> None:
    pipeline = await save_drafted_pipeline([PASSPORT])

    with pytest.raises(ConflictError, match="isn't approved"):
        await start_case(make_request(pipeline.pipeline_id))


async def test_start_case_raises_when_no_pipeline_has_the_id() -> None:
    with pytest.raises(NotFoundError):
        await start_case(make_request("pip_missing"))


def make_request(pipeline_id: str, *customer_groups: str) -> StartCaseRequest:
    """What a customer sends: the pipeline, and the groups they chose."""
    return StartCaseRequest(pipeline_id=pipeline_id, customer_groups=list(customer_groups))
