"""Tests for POST /api/v1/pipelines/{pipeline_id}/approval: the admin approves a pipeline."""

from http import HTTPStatus

import pytest
from httpx import ASGITransport, AsyncClient, Response

from casefile.api.app import create_app
from casefile.pipeline import NewPipeline, Pipeline, RuleSet
from casefile.store.repository.pipeline import create_pipeline, get_pipeline, save_draft
from tests.factories import make_rule_set

pytestmark = pytest.mark.usefixtures("test_database")

NEW_PIPELINE = NewPipeline(
    country="SA",
    customer="individual",
    product="investment account",
    instruction="Onboard Saudi investors with identity checks.",
)


async def post_approval(pipeline_id: str) -> Response:
    """Approve the pipeline."""
    transport = ASGITransport(app=create_app())
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        return await client.post(f"/api/v1/pipelines/{pipeline_id}/approval")


async def test_returns_201_with_the_pipeline_approved_and_its_rules_kept() -> None:
    drafted = await make_drafted_pipeline(make_rule_set())

    response = await post_approval(drafted.pipeline_id)

    body = response.json()
    saved = await get_pipeline(drafted.pipeline_id)
    assert response.status_code == HTTPStatus.CREATED
    assert body["status"] == "approved"
    assert body["approvedAt"] is not None
    assert saved.status == "approved"
    assert saved.rule_set == drafted.rule_set


async def test_returns_409_and_keeps_the_first_date_when_approved_twice() -> None:
    drafted = await make_drafted_pipeline(make_rule_set())
    await post_approval(drafted.pipeline_id)
    approved = await get_pipeline(drafted.pipeline_id)

    response = await post_approval(drafted.pipeline_id)

    assert response.status_code == HTTPStatus.CONFLICT
    assert await get_pipeline(drafted.pipeline_id) == approved


async def test_returns_422_when_the_pipeline_has_no_rule() -> None:
    drafted = await make_drafted_pipeline(RuleSet(documents=[], rules=[], unchecked=[]))

    response = await post_approval(drafted.pipeline_id)

    assert response.status_code == HTTPStatus.UNPROCESSABLE_ENTITY
    assert await get_pipeline(drafted.pipeline_id) == drafted


async def test_returns_409_before_the_rules_are_drafted() -> None:
    researching = await create_pipeline(NEW_PIPELINE)

    response = await post_approval(researching.pipeline_id)

    assert response.status_code == HTTPStatus.CONFLICT


async def test_returns_404_when_no_pipeline_has_the_id() -> None:
    response = await post_approval("pip_missing")

    assert response.status_code == HTTPStatus.NOT_FOUND


async def make_drafted_pipeline(rule_set: RuleSet) -> Pipeline:
    """A saved pipeline whose drafted rules wait for the admin's approval."""
    pipeline = await create_pipeline(NEW_PIPELINE)
    await save_draft(pipeline.pipeline_id, rule_set)
    return await get_pipeline(pipeline.pipeline_id)
