"""Settings every test shares."""

import os

import pytest

from casefile.ai import client
from tests.fakes.model_client import FakeModelClient

# Tests never send traces to a real backend, even inside the dev container where one is set.
os.environ.pop("OTEL_EXPORTER_OTLP_ENDPOINT", None)


@pytest.fixture(autouse=True)
def fake_model(monkeypatch: pytest.MonkeyPatch) -> FakeModelClient:
    """Swap the real model for a fake in every test, so no test ever calls a model or costs money.

    A test that needs the model gives it answers: fake_model.answers.append(...).
    """
    fake = FakeModelClient(answers=[])
    monkeypatch.setattr(client, "model_client", fake)
    return fake
