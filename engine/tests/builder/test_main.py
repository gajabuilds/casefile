"""Tests for the builder's entry points."""

import pytest

from casefile.api.routes.builder.setup_pipeline.models import PipelineRequest
from casefile.builder import main as builder
from casefile.builder.receive.schema import ScopeVerdict
from casefile.errors import RequestRejectedError
from tests.factories import make_found_pages, make_picks, make_search_plan
from tests.fakes.model_client import FakeModelClient
from tests.fakes.web_search import FakeWebSearchClient

REQUEST = PipelineRequest(
    country="SA",
    customer="individual",
    product="investment account",
    instruction="Onboard Saudi investors with identity checks.",
)


IN_SCOPE = ScopeVerdict(reason="KYC.", in_scope=True)


async def test_setup_returns_a_new_pipeline_id(
    fake_model: FakeModelClient, fake_search: FakeWebSearchClient
) -> None:
    fake_search.pages.extend(make_found_pages())
    fake_model.answers.extend([IN_SCOPE, make_search_plan(), make_picks()])

    setup = await builder.setup_pipeline(REQUEST)

    assert setup.pipeline_id.startswith("pip_")


async def test_setup_researches_a_request_it_accepts(
    fake_model: FakeModelClient, fake_search: FakeWebSearchClient
) -> None:
    fake_search.pages.extend(make_found_pages())
    answers = [IN_SCOPE, make_search_plan(), make_picks()]
    fake_model.answers.extend(answers)

    await builder.setup_pipeline(REQUEST)

    assert len(fake_model.questions) == len(answers)
    assert fake_search.searches != []


async def test_setup_rejects_an_out_of_scope_request_with_the_reason(
    fake_model: FakeModelClient,
) -> None:
    fake_model.answers.append(ScopeVerdict(reason="Not KYC.", in_scope=False))

    with pytest.raises(RequestRejectedError) as rejected:
        await builder.setup_pipeline(REQUEST)

    assert rejected.value.reason == "Not KYC."


async def test_setup_does_not_research_a_rejected_request(
    fake_model: FakeModelClient, fake_search: FakeWebSearchClient
) -> None:
    fake_model.answers.append(ScopeVerdict(reason="Not KYC.", in_scope=False))

    with pytest.raises(RequestRejectedError):
        await builder.setup_pipeline(REQUEST)

    assert len(fake_model.questions) == 1
    assert fake_search.searches == []
