"""Tests for POST /api/v1/pipelines/{pipeline_id}/research: researching a pipeline again."""

from http import HTTPStatus
from typing import Any

import pytest
from httpx import ASGITransport, AsyncClient, Response

from casefile.api.app import create_app
from casefile.builder.receive.schema import ScopeVerdict
from casefile.errors import ErrorCode
from casefile.pipeline import NewPipeline, Pipeline
from casefile.store.repository.pipeline import (
    create_pipeline,
    get_pipeline,
    save_research_failure,
)
from tests.factories import make_found_pages, make_picks, make_search_plan
from tests.fakes.model_client import FakeModelClient
from tests.fakes.web_search import FakeWebSearchClient

pytestmark = pytest.mark.usefixtures("test_database")

SAVED_REQUEST: dict[str, Any] = {
    "country": "SA",
    "customer": "individual",
    "product": "investment account",
    "instruction": "Onboard Saudi investors with identity checks.",
}

# The admin's Edit request: the same process for companies.
CHANGED_REQUEST: dict[str, Any] = {**SAVED_REQUEST, "customer": "company"}

OUT_OF_SCOPE = ScopeVerdict(reason="It asks for a marketing plan, not KYC.", in_scope=False)


@pytest.fixture
def researchable(fake_model: FakeModelClient, fake_search: FakeWebSearchClient) -> None:
    """Research finds pages for the saved words, with no step 1 answer needed."""
    fake_search.pages.extend(make_found_pages())
    fake_model.answers.extend([make_search_plan(), make_picks()])


async def post_research(pipeline_id: str, body: dict[str, Any]) -> Response:
    """Ask to research the pipeline again. The test client returns once the research ends too."""
    transport = ASGITransport(app=create_app())
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        return await client.post(f"/api/v1/pipelines/{pipeline_id}/research", json=body)


@pytest.mark.usefixtures("researchable")
async def test_returns_202_with_the_same_pipeline_researching_again() -> None:
    failed = await make_failed_pipeline()

    response = await post_research(failed.pipeline_id, SAVED_REQUEST)

    assert response.status_code == HTTPStatus.ACCEPTED
    assert response.json() == {"pipelineId": failed.pipeline_id, "status": "researching"}


@pytest.mark.usefixtures("researchable")
async def test_replaces_the_failure_with_the_new_research_in_the_background() -> None:
    failed = await make_failed_pipeline()

    await post_research(failed.pipeline_id, SAVED_REQUEST)

    researched = await get_pipeline(failed.pipeline_id)
    assert researched.status == "sources_ready"
    assert researched.error_code is None


async def test_returns_422_and_changes_nothing_when_the_changed_words_are_not_kyc(
    fake_model: FakeModelClient,
) -> None:
    failed = await make_failed_pipeline()
    fake_model.answers.append(OUT_OF_SCOPE)

    response = await post_research(failed.pipeline_id, CHANGED_REQUEST)

    assert response.status_code == HTTPStatus.UNPROCESSABLE_ENTITY
    assert response.json()["detail"] == OUT_OF_SCOPE.reason
    assert await get_pipeline(failed.pipeline_id) == failed


async def test_returns_409_while_the_research_still_runs() -> None:
    researching = await create_pipeline(NewPipeline(**SAVED_REQUEST))

    response = await post_research(researching.pipeline_id, SAVED_REQUEST)

    assert response.status_code == HTTPStatus.CONFLICT


async def test_returns_404_when_no_pipeline_has_the_id() -> None:
    response = await post_research("pip_missing", SAVED_REQUEST)

    assert response.status_code == HTTPStatus.NOT_FOUND


async def test_returns_422_when_the_request_has_an_unknown_field() -> None:
    failed = await make_failed_pipeline()

    response = await post_research(failed.pipeline_id, {**SAVED_REQUEST, "approve": True})

    assert response.status_code == HTTPStatus.UNPROCESSABLE_ENTITY


async def make_failed_pipeline() -> Pipeline:
    """A saved pipeline whose research failed because the web search was down."""
    pipeline = await create_pipeline(NewPipeline(**SAVED_REQUEST))
    await save_research_failure(pipeline.pipeline_id, ErrorCode.SEARCH_UNAVAILABLE)
    return await get_pipeline(pipeline.pipeline_id)
