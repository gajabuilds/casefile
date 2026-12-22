"""Tests for PATCH /api/v1/pipelines/{pipeline_id}/sources: the admin edits the sources."""

from http import HTTPStatus
from typing import Any

import pytest
from httpx import ASGITransport, AsyncClient, Response

from casefile.api.app import create_app
from casefile.pipeline import NewPipeline, Pipeline
from casefile.store.repository.pipeline import create_pipeline, get_pipeline, save_research
from tests.factories import IDENTITY_PAGE, make_research_with_an_empty_area

pytestmark = pytest.mark.usefixtures("test_database")

NEW_PIPELINE = NewPipeline(
    country="SA",
    customer="individual",
    product="investment account",
    instruction="Onboard Saudi investors with identity checks.",
)

ADDED_URL = "https://www.sama.gov.sa/en/address-rules"

# The admin keeps the identity page and adds an address page by its link.
REVIEW: dict[str, Any] = {
    "summary": "Onboard Saudi investors, checking who they are and where they live.",
    "areas": [
        {"area": "identity", "sourceUrls": [IDENTITY_PAGE.url]},
        {"area": "address", "sourceUrls": [ADDED_URL]},
    ],
}


async def patch_sources(pipeline_id: str, body: dict[str, Any]) -> Response:
    """Send the admin's review of the pipeline."""
    transport = ASGITransport(app=create_app())
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        return await client.patch(f"/api/v1/pipelines/{pipeline_id}/sources", json=body)


async def test_returns_200_with_the_research_as_saved() -> None:
    ready = await make_ready_pipeline()

    response = await patch_sources(ready.pipeline_id, REVIEW)

    body = response.json()
    added = body["areas"][1]["sources"][0]
    saved = await get_pipeline(ready.pipeline_id)
    assert response.status_code == HTTPStatus.OK
    assert body["intent"]["summary"] == REVIEW["summary"]
    assert saved.research is not None
    assert body == saved.research.model_dump(mode="json")
    assert added == {
        "url": ADDED_URL,
        "title": ADDED_URL,
        "reason": None,
        "quote": None,
        "origin": "admin",
        "status": "pending",
        "problem": None,
    }


async def test_returns_422_with_the_rule_when_an_area_is_not_one_research_found() -> None:
    ready = await make_ready_pipeline()
    review = {**REVIEW, "areas": [{"area": "income", "sourceUrls": [ADDED_URL]}]}

    response = await patch_sources(ready.pipeline_id, review)

    assert response.status_code == HTTPStatus.UNPROCESSABLE_ENTITY
    assert "no area called income" in response.json()["detail"]
    assert await get_pipeline(ready.pipeline_id) == ready


async def test_returns_422_when_the_review_has_an_unknown_field() -> None:
    ready = await make_ready_pipeline()

    response = await patch_sources(ready.pipeline_id, {**REVIEW, "status": "approved"})

    assert response.status_code == HTTPStatus.UNPROCESSABLE_ENTITY


async def test_returns_422_when_the_description_is_empty() -> None:
    ready = await make_ready_pipeline()

    response = await patch_sources(ready.pipeline_id, {**REVIEW, "summary": "   "})

    assert response.status_code == HTTPStatus.UNPROCESSABLE_ENTITY


async def test_returns_409_while_the_research_still_runs() -> None:
    researching = await create_pipeline(NEW_PIPELINE)

    response = await patch_sources(researching.pipeline_id, REVIEW)

    assert response.status_code == HTTPStatus.CONFLICT


async def test_returns_404_when_no_pipeline_has_the_id() -> None:
    response = await patch_sources("pip_missing", REVIEW)

    assert response.status_code == HTTPStatus.NOT_FOUND


async def make_ready_pipeline() -> Pipeline:
    """A saved pipeline whose sources wait for review: identity has a page, address has none."""
    pipeline = await create_pipeline(NEW_PIPELINE)
    await save_research(pipeline.pipeline_id, make_research_with_an_empty_area())
    return await get_pipeline(pipeline.pipeline_id)
