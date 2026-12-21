"""Tests for the model client: what it sends through LiteLLM and how it reads the answer.

No test calls a model: LiteLLM, the edge of the system, is replaced by a stand-in that records
each call and gives a scripted answer.
"""

from dataclasses import dataclass

import litellm
import pytest
from pydantic import BaseModel

from casefile.ai.client import JSON_MODE_INSTRUCTIONS, LiteLLMClient
from casefile.config import settings
from casefile.errors import AIError

ANTHROPIC_MODEL = "anthropic/claude-haiku-5-5"
DEEPSEEK_MODEL = "deepseek/deepseek-flash"
INSTRUCTIONS = "Say whether the request describes a KYC process."

# Building a ModelResponse makes Pydantic warn about types inside LiteLLM itself, which mark some
# fields ReadOnly. The warnings are about LiteLLM's code, not the client's: these tests skip them.
pytestmark = pytest.mark.filterwarnings(
    "ignore:Item .* on TypedDict class .* is using the `ReadOnly` qualifier:UserWarning"
)


class Verdict(BaseModel):
    """A small answer shape, standing in for a step's output."""

    is_kyc: bool


@dataclass
class SentCall:
    """What the client sent to LiteLLM in one call."""

    model: str
    messages: list[dict[str, str]]
    response_format: object


def answer_with(monkeypatch: pytest.MonkeyPatch, *answers: str | None) -> list[SentCall]:
    """Make LiteLLM give `answers` in order, one per call; return the list each call goes in."""
    calls: list[SentCall] = []

    async def stand_in(
        *,
        model: str,
        messages: list[dict[str, str]],
        response_format: object,
        reasoning_effort: str,
    ) -> litellm.ModelResponse:
        answer = answers[len(calls)]
        calls.append(SentCall(model=model, messages=messages, response_format=response_format))
        message = {"role": "assistant", "content": answer}
        return litellm.ModelResponse(choices=[{"message": message}])

    monkeypatch.setattr(litellm, "acompletion", stand_in)
    return calls


async def ask_for_verdict(model: str) -> Verdict:
    """Ask the client one question, the way a step does."""
    return await LiteLLMClient().ask(
        model=model,
        instructions=INSTRUCTIONS,
        content="Onboard investors with identity and address checks.",
        output_type=Verdict,
        effort="low",
    )


async def test_ask_sends_the_schema_as_response_format_when_the_provider_takes_one(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    calls = answer_with(monkeypatch, '{"is_kyc": true}')

    await ask_for_verdict(ANTHROPIC_MODEL)

    assert calls[0].response_format is Verdict
    assert calls[0].messages[0] == {"role": "system", "content": INSTRUCTIONS}


async def test_ask_puts_the_schema_in_the_instructions_when_the_model_is_deepseek(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    calls = answer_with(monkeypatch, '{"is_kyc": true}')

    await ask_for_verdict(DEEPSEEK_MODEL)

    system_prompt = calls[0].messages[0]["content"]
    assert calls[0].response_format == {"type": "json_object"}
    assert system_prompt.startswith(INSTRUCTIONS)
    assert JSON_MODE_INSTRUCTIONS in system_prompt
    assert '"is_kyc"' in system_prompt


@pytest.mark.parametrize("model", [ANTHROPIC_MODEL, DEEPSEEK_MODEL], ids=["anthropic", "deepseek"])
async def test_ask_returns_the_answer_in_the_shape_asked_for_when_it_parses(
    monkeypatch: pytest.MonkeyPatch,
    model: str,
) -> None:
    answer_with(monkeypatch, '{"is_kyc": false}')

    verdict = await ask_for_verdict(model)

    assert verdict == Verdict(is_kyc=False)


async def test_ask_asks_again_when_the_first_answer_is_blank(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    answers = ["  \n", '{"is_kyc": true}']
    calls = answer_with(monkeypatch, *answers)

    verdict = await ask_for_verdict(DEEPSEEK_MODEL)

    assert verdict == Verdict(is_kyc=True)
    assert len(calls) == len(answers)


@pytest.mark.parametrize("answer", [None, "  \n"], ids=["none", "only-spaces"])
async def test_ask_raises_ai_error_when_every_attempt_gives_no_answer(
    monkeypatch: pytest.MonkeyPatch,
    answer: str | None,
) -> None:
    attempts = 1 + settings.model_retries
    calls = answer_with(monkeypatch, *[answer] * attempts)

    with pytest.raises(AIError, match="returned no answer"):
        await ask_for_verdict(DEEPSEEK_MODEL)

    assert len(calls) == attempts
