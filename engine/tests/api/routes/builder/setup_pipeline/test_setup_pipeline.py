"""Tests for POST /api/v1/pipelines: the request the admin sends to set up a pipeline."""

from http import HTTPStatus
from typing import Any

import pytest
from httpx import ASGITransport, AsyncClient, Response

from casefile.api.app import create_app
from casefile.builder.receive.schema import ScopeVerdict
from casefile.errors import SearchError
from tests.factories import make_found_pages, make_picks, make_search_plan
from tests.fakes.model_client import FakeModelClient
from tests.fakes.web_search import FakeWebSearchClient

VALID_REQUEST: dict[str, Any] = {
    "country": "SA",
    "customer": "individual",
    "product": "investment account",
    "sources": ["https://www.cma.gov.sa/en/RulesRegulations/Regulations"],
    "instruction": "Onboard Saudi resident investors with identity and address checks.",
}


IN_SCOPE = ScopeVerdict(reason="It asks for KYC onboarding checks.", in_scope=True)
OUT_OF_SCOPE = ScopeVerdict(reason="It asks for a marketing plan, not KYC.", in_scope=False)


@pytest.fixture
def researchable(fake_model: FakeModelClient, fake_search: FakeWebSearchClient) -> None:
    """The model accepts the request and researches it, and the searches find pages."""
    fake_search.pages.extend(make_found_pages())
    fake_model.answers.extend([IN_SCOPE, make_search_plan(), make_picks()])


async def post_setup(body: dict[str, Any]) -> Response:
    transport = ASGITransport(app=create_app())
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        return await client.post("/api/v1/pipelines", json=body)


@pytest.mark.usefixtures("researchable")
async def test_returns_a_new_pipeline_id_for_a_valid_request() -> None:
    response = await post_setup(VALID_REQUEST)

    assert response.status_code == HTTPStatus.CREATED
    assert response.json()["pipelineId"].startswith("pip_")


@pytest.mark.usefixtures("researchable")
async def test_returns_only_the_id_not_the_research() -> None:
    response = await post_setup(VALID_REQUEST)

    assert set(response.json()) == {"pipelineId"}


async def test_returns_502_when_an_area_still_has_no_search_after_the_retry(
    fake_model: FakeModelClient,
) -> None:
    incomplete = make_search_plan(empty_areas=("income",))
    fake_model.answers.extend([IN_SCOPE, incomplete, incomplete])

    response = await post_setup(VALID_REQUEST)

    assert response.status_code == HTTPStatus.BAD_GATEWAY
    assert "income" in response.json()["detail"]


async def test_returns_502_when_the_web_search_fails(
    fake_model: FakeModelClient, fake_search: FakeWebSearchClient
) -> None:
    fake_search.error = SearchError("the web search failed: tavily_search returned an error")
    fake_model.answers.extend([IN_SCOPE, make_search_plan()])

    response = await post_setup(VALID_REQUEST)

    assert response.status_code == HTTPStatus.BAD_GATEWAY
    assert "web search failed" in response.json()["detail"]


@pytest.mark.usefixtures("researchable")
async def test_accepts_a_request_with_no_sources() -> None:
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
