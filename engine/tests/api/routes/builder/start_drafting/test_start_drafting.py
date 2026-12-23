"""Tests for POST /api/v1/pipelines/{pipeline_id}/rules: the admin asks for the rules again."""

from http import HTTPStatus

import pytest
from httpx import ASGITransport, AsyncClient, Response

from casefile.api.app import create_app
from casefile.errors import ErrorCode
from casefile.pipeline import NewPipeline, Pipeline
from casefile.store.repository.pipeline import (
    create_pipeline,
    get_pipeline,
    return_drafting_failure,
    save_requirements,
    save_research,
)
from tests.factories import (
    make_draft,
    make_drafted_rule,
    make_requirement,
    make_research,
    make_rule,
)
from tests.fakes.model_client import FakeModelClient

pytestmark = pytest.mark.usefixtures("test_database")

NEW_PIPELINE = NewPipeline(
    country="SA",
    customer="individual",
    product="investment account",
    instruction="Onboard Saudi investors with identity checks.",
)


async def post_rules(pipeline_id: str) -> Response:
    """Ask for the pipeline's rules."""
    transport = ASGITransport(app=create_app())
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        return await client.post(f"/api/v1/pipelines/{pipeline_id}/rules")


async def fetch(pipeline_id: str) -> Response:
    """Fetch the pipeline, as the web app does while it waits."""
    transport = ASGITransport(app=create_app())
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        return await client.get(f"/api/v1/pipelines/{pipeline_id}")


async def test_returns_202_with_the_rules_drafting(fake_model: FakeModelClient) -> None:
    fake_model.answers.append(make_draft(make_drafted_rule()))
    extracted = await make_extracted_pipeline()

    response = await post_rules(extracted.pipeline_id)

    assert response.status_code == HTTPStatus.ACCEPTED
    assert response.json()["status"] == "drafting"
    assert response.json()["ruleSet"] is None


async def test_drafts_the_rules_in_the_background_and_sends_them_in_camel_case(
    fake_model: FakeModelClient,
) -> None:
    fake_model.answers.append(make_draft(make_drafted_rule("max_age")))
    extracted = await make_extracted_pipeline()

    await post_rules(extracted.pipeline_id)

    body = (await fetch(extracted.pipeline_id)).json()
    rule = body["ruleSet"]["rules"][0]
    assert body["status"] == "draft"
    assert rule["ruleId"] == "max_age_check"
    assert rule["maxAgeDays"] == make_rule("max_age").max_age_days
    assert rule["source"]["quote"] == make_requirement().quote


async def test_returns_404_when_no_pipeline_has_the_id() -> None:
    response = await post_rules("pip_missing")

    assert response.status_code == HTTPStatus.NOT_FOUND


async def test_returns_409_and_changes_nothing_before_the_requirements_are_listed() -> None:
    pipeline = await create_pipeline(NEW_PIPELINE)
    await save_research(pipeline.pipeline_id, make_research())
    ready = await get_pipeline(pipeline.pipeline_id)

    response = await post_rules(ready.pipeline_id)

    assert response.status_code == HTTPStatus.CONFLICT
    assert await get_pipeline(ready.pipeline_id) == ready


async def make_extracted_pipeline() -> Pipeline:
    """A saved pipeline listing make_requirement(), handed back: its drafting stopped."""
    pipeline = await create_pipeline(NEW_PIPELINE)
    research = make_research()
    area = research.areas[0].model_copy(update={"requirements": [make_requirement()]})
    await save_requirements(pipeline.pipeline_id, research.model_copy(update={"areas": [area]}))
    await return_drafting_failure(pipeline.pipeline_id, ErrorCode.AI_UNAVAILABLE)
    return await get_pipeline(pipeline.pipeline_id)
