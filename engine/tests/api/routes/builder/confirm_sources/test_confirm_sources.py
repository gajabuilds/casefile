"""Tests for POST /api/v1/pipelines/{pipeline_id}/sources: the admin confirms the sources."""

from http import HTTPStatus

import pytest
from httpx import ASGITransport, AsyncClient, Response

from casefile.api.app import create_app
from casefile.pipeline import NewPipeline, Pipeline, Research
from casefile.store.repository.pipeline import (
    create_pipeline,
    get_pipeline,
    mark_saving_pages,
    save_research,
)
from tests.factories import (
    make_draft,
    make_drafted_rule,
    make_flags,
    make_found_requirements,
    make_research,
    make_research_with_an_empty_area,
    make_rule_page_text,
)
from tests.fakes.model_client import FakeModelClient
from tests.fakes.page_reader import FakePageReader

pytestmark = pytest.mark.usefixtures("test_database")

NEW_PIPELINE = NewPipeline(
    country="SA",
    customer="individual",
    product="investment account",
    instruction="Onboard Saudi investors with identity checks.",
)


async def post_sources(pipeline_id: str) -> Response:
    """Confirm the pipeline's sources."""
    transport = ASGITransport(app=create_app())
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        return await client.post(f"/api/v1/pipelines/{pipeline_id}/sources")


async def test_returns_202_with_the_pages_saving() -> None:
    ready = await make_ready_pipeline(make_research())

    response = await post_sources(ready.pipeline_id)

    assert response.status_code == HTTPStatus.ACCEPTED
    assert response.json()["status"] == "saving_pages"


async def test_reads_every_page_and_drafts_the_rules_in_the_background(
    fake_reader: FakePageReader, fake_model: FakeModelClient
) -> None:
    research = make_research()
    fake_reader.texts[research.areas[0].sources[0].url] = make_rule_page_text()
    fake_model.answers.extend(
        [make_found_requirements(), make_flags(), make_draft(make_drafted_rule())]
    )
    ready = await make_ready_pipeline(research)

    await post_sources(ready.pipeline_id)

    drafted = await get_pipeline(ready.pipeline_id)
    assert drafted.status == "draft"


async def test_returns_422_with_the_rule_while_an_area_has_no_page() -> None:
    ready = await make_ready_pipeline(make_research_with_an_empty_area())

    response = await post_sources(ready.pipeline_id)

    assert response.status_code == HTTPStatus.UNPROCESSABLE_ENTITY
    assert "address has no page" in response.json()["detail"]
    assert await get_pipeline(ready.pipeline_id) == ready


async def test_returns_409_while_the_pages_are_saving() -> None:
    ready = await make_ready_pipeline(make_research())
    await mark_saving_pages(ready.pipeline_id)

    response = await post_sources(ready.pipeline_id)

    assert response.status_code == HTTPStatus.CONFLICT


async def test_returns_404_when_no_pipeline_has_the_id() -> None:
    response = await post_sources("pip_missing")

    assert response.status_code == HTTPStatus.NOT_FOUND


async def make_ready_pipeline(research: Research) -> Pipeline:
    """A saved pipeline whose sources, as given, wait for review."""
    pipeline = await create_pipeline(NEW_PIPELINE)
    await save_research(pipeline.pipeline_id, research)
    return await get_pipeline(pipeline.pipeline_id)
