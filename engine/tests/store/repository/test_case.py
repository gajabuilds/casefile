"""Tests for the case repository: saving a case, and reading it back."""

import pytest

from casefile.case import NewCase
from casefile.errors import NotFoundError
from casefile.store.repository.case import create_case, get_case
from tests.saved_pipelines import GROUPED_DOCUMENTS, save_approved_pipeline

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
