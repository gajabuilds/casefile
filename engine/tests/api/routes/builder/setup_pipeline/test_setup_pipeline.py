"""Tests for POST /api/v1/pipelines: the request the admin sends to set up a pipeline."""

from http import HTTPStatus
from typing import Any

import pytest
from httpx import ASGITransport, AsyncClient, Response

from casefile.api.app import create_app
from casefile.builder.receive.schema import ScopeVerdict
from tests.fakes.model_client import FakeModelClient

VALID_REQUEST: dict[str, Any] = {
    "country": "SA",
    "customer": "individual",
    "product": "investment account",
    "sources": ["https://www.cma.gov.sa/en/RulesRegulations/Regulations"],
    "instruction": "Onboard Saudi resident investors with identity and address checks.",
}


IN_SCOPE = ScopeVerdict(reason="It asks for KYC onboarding checks.", in_scope=True)
OUT_OF_SCOPE = ScopeVerdict(reason="It asks for a marketing plan, not KYC.", in_scope=False)


async def post_setup(body: dict[str, Any]) -> Response:
    transport = ASGITransport(app=create_app())
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        return await client.post("/api/v1/pipelines", json=body)


async def test_returns_a_new_pipeline_id_for_a_valid_request(fake_model: FakeModelClient) -> None:
    fake_model.answers.append(IN_SCOPE)

    response = await post_setup(VALID_REQUEST)

    assert response.status_code == HTTPStatus.CREATED
    assert response.json()["pipelineId"].startswith("pip_")


async def test_accepts_a_request_with_no_sources(fake_model: FakeModelClient) -> None:
    fake_model.answers.append(IN_SCOPE)
    body = {key: value for key, value in VALID_REQUEST.items() if key != "sources"}

    response = await post_setup(body)

    assert response.status_code == HTTPStatus.CREATED


@pytest.mark.parametrize("field", ["country", "customer", "product", "instruction"])
async def test_rejects_a_request_missing_a_required_field(field: str) -> None:
    body = {key: value for key, value in VALID_REQUEST.items() if key != field}

    response = await post_setup(body)

    assert response.status_code == HTTPStatus.UNPROCESSABLE_ENTITY


@pytest.mark.parametrize("field", ["country", "customer", "product", "instruction"])
async def test_rejects_a_field_that_is_only_spaces(field: str) -> None:
    response = await post_setup({**VALID_REQUEST, field: "   "})

    assert response.status_code == HTTPStatus.UNPROCESSABLE_ENTITY


@pytest.mark.parametrize("source", ["http://www.cma.gov.sa/x", "not a link"])
async def test_rejects_a_source_that_is_not_a_secure_link(source: str) -> None:
    response = await post_setup({**VALID_REQUEST, "sources": [source]})

    assert response.status_code == HTTPStatus.UNPROCESSABLE_ENTITY


async def test_rejects_an_unknown_field() -> None:
    response = await post_setup({**VALID_REQUEST, "priority": "high"})

    assert response.status_code == HTTPStatus.UNPROCESSABLE_ENTITY


async def test_rejects_a_request_that_is_not_about_kyc_with_the_reason(
    fake_model: FakeModelClient,
) -> None:
    fake_model.answers.append(OUT_OF_SCOPE)

    response = await post_setup(VALID_REQUEST)

    assert response.status_code == HTTPStatus.UNPROCESSABLE_ENTITY
    assert response.json()["detail"] == OUT_OF_SCOPE.reason


async def test_does_not_ask_the_model_about_an_invalid_request(fake_model: FakeModelClient) -> None:
    await post_setup({**VALID_REQUEST, "instruction": "  "})

    assert fake_model.questions == []
