"""Tests for PATCH /api/v1/pipelines/{pipeline_id}/rules: the admin edits the drafted rules."""

from http import HTTPStatus
from typing import Any

import pytest
from httpx import ASGITransport, AsyncClient, Response

from casefile.api.app import create_app
from casefile.pipeline import NewPipeline, Pipeline, RuleSet
from casefile.store.repository.pipeline import (
    create_pipeline,
    get_pipeline,
    mark_approved,
    save_draft,
)
from tests.factories import DOCUMENTS, make_rule

pytestmark = pytest.mark.usefixtures("test_database")

NEW_PIPELINE = NewPipeline(
    country="SA",
    customer="individual",
    product="investment account",
    instruction="Onboard Saudi investors with identity checks.",
)

# The admin keeps the rule on the utility bill, at 60 days, for foreign residents only.
EDITS: dict[str, Any] = {
    "rules": [{"ruleId": "max_age_check", "maxAgeDays": 60, "tolerancePercent": None}],
    "documents": [{"name": "utility_bill", "onlyFor": "Foreign residents"}],
}


async def patch_rules(pipeline_id: str, body: dict[str, Any]) -> Response:
    """Send the admin's edits to the pipeline's rules."""
    transport = ASGITransport(app=create_app())
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        return await client.patch(f"/api/v1/pipelines/{pipeline_id}/rules", json=body)


async def test_returns_200_with_the_rules_as_saved_in_camel_case() -> None:
    drafted = await make_drafted_pipeline()

    response = await patch_rules(drafted.pipeline_id, EDITS)

    body = response.json()
    saved = await get_pipeline(drafted.pipeline_id)
    assert response.status_code == HTTPStatus.OK
    assert [rule["ruleId"] for rule in body["rules"]] == ["max_age_check"]
    assert body["rules"][0]["maxAgeDays"] == EDITS["rules"][0]["maxAgeDays"]
    assert body["documents"][0]["onlyFor"] == "Foreign residents"
    assert saved.status == "draft"
    assert saved.rule_set is not None
    assert body == saved.rule_set.model_dump(mode="json", by_alias=True)


@pytest.mark.parametrize(
    "change",
    [
        pytest.param({"rules": []}, id="no rule kept"),
        pytest.param({"rules": [{"ruleId": "made_up", "maxAgeDays": 60}]}, id="unknown rule"),
        pytest.param({"rules": [{"ruleId": "max_age_check", "maxAgeDays": 0}]}, id="zero days"),
        pytest.param({"documents": [{"name": "passport", "onlyFor": " "}]}, id="blank customers"),
        pytest.param({"status": "approved"}, id="unknown field"),
        pytest.param(
            {"rules": [{"ruleId": "max_age_check", "maxAgeDays": 60, "quote": "Made up."}]},
            id="a quote",
        ),
    ],
)
async def test_returns_422_and_saves_nothing_when_an_edit_breaks_a_rule(
    change: dict[str, Any],
) -> None:
    drafted = await make_drafted_pipeline()

    response = await patch_rules(drafted.pipeline_id, {**EDITS, **change})

    assert response.status_code == HTTPStatus.UNPROCESSABLE_ENTITY
    assert await get_pipeline(drafted.pipeline_id) == drafted


async def test_returns_409_and_changes_nothing_once_the_pipeline_is_approved() -> None:
    drafted = await make_drafted_pipeline()
    approved = await mark_approved(drafted.pipeline_id)

    response = await patch_rules(drafted.pipeline_id, EDITS)

    assert response.status_code == HTTPStatus.CONFLICT
    assert await get_pipeline(drafted.pipeline_id) == approved


async def test_returns_409_before_the_rules_are_drafted() -> None:
    researching = await create_pipeline(NEW_PIPELINE)

    response = await patch_rules(researching.pipeline_id, EDITS)

    assert response.status_code == HTTPStatus.CONFLICT


async def test_returns_404_when_no_pipeline_has_the_id() -> None:
    response = await patch_rules("pip_missing", EDITS)

    assert response.status_code == HTTPStatus.NOT_FOUND


async def make_drafted_pipeline() -> Pipeline:
    """A saved pipeline with two drafted rules: a passport uploaded, and a recent utility bill."""
    pipeline = await create_pipeline(NEW_PIPELINE)
    rules = [make_rule("required_document"), make_rule("max_age")]
    await save_draft(pipeline.pipeline_id, RuleSet(documents=DOCUMENTS, rules=rules, unchecked=[]))
    return await get_pipeline(pipeline.pipeline_id)
