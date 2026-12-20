"""Tests for the builder's entry points."""

import pytest

from casefile.api.routes.builder.setup_pipeline.models import PipelineRequest
from casefile.builder import main as builder
from casefile.builder.receive.schema import ScopeVerdict
from casefile.errors import RequestRejectedError
from tests.fakes.model_client import FakeModelClient

REQUEST = PipelineRequest(
    country="SA",
    customer="individual",
    product="investment account",
    instruction="Onboard Saudi investors with identity checks.",
)


async def test_setup_returns_a_new_pipeline_id(fake_model: FakeModelClient) -> None:
    fake_model.answers.append(ScopeVerdict(reason="KYC.", in_scope=True))

    pipeline_id = await builder.setup_pipeline(REQUEST)

    assert pipeline_id.startswith("pip_")


async def test_setup_rejects_an_out_of_scope_request_with_the_reason(
    fake_model: FakeModelClient,
) -> None:
    fake_model.answers.append(ScopeVerdict(reason="Not KYC.", in_scope=False))

    with pytest.raises(RequestRejectedError) as rejected:
        await builder.setup_pipeline(REQUEST)

    assert rejected.value.reason == "Not KYC."
