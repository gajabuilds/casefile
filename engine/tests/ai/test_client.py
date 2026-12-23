"""Tests for the model client: what it sends through LiteLLM and how it reads the answer.

No test calls a model: LiteLLM, the edge of the system, is replaced by a stand-in that records
each call and gives a scripted answer.
"""

from dataclasses import dataclass
from pathlib import Path

import litellm
import pytest
from opentelemetry.sdk.trace import TracerProvider
from opentelemetry.sdk.trace.export import SimpleSpanProcessor
from opentelemetry.sdk.trace.export.in_memory_span_exporter import InMemorySpanExporter
from pydantic import BaseModel
from structlog.testing import capture_logs

from casefile.ai import client
from casefile.ai.client import JSON_MODE_INSTRUCTIONS, LiteLLMClient, Prompt, load_prompt
from casefile.ai.file_question import FileQuestion, message_content
from casefile.config import settings
from casefile.errors import AIError

ANTHROPIC_MODEL = "anthropic/claude-haiku-5-5"
DEEPSEEK_MODEL = "deepseek/deepseek-flash"
UNPRICED_MODEL = "deepseek/a-model-litellm-has-no-price-for"
INSTRUCTIONS = "Say whether the request describes a KYC process."
PROMPT = Prompt(name="receive", version=3, instructions=INSTRUCTIONS)

PDF_QUESTION = FileQuestion(
    text="Is this a KYC document?", file=b"%PDF-1.7 specimen", content_type="application/pdf"
)

# The tokens every scripted answer reports using.
USAGE = litellm.Usage(prompt_tokens=120, completion_tokens=30, total_tokens=150)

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
        return litellm.ModelResponse(model=model, choices=[{"message": message}], usage=USAGE)

    monkeypatch.setattr(litellm, "acompletion", stand_in)
    return calls


async def ask_for_verdict(model: str) -> Verdict:
    """Ask the client one question, the way a step does."""
    return await LiteLLMClient().ask(
        model=model,
        prompt=PROMPT,
        content="Onboard investors with identity and address checks.",
        output_type=Verdict,
        effort="low",
    )


async def ask_about_a_pdf(model: str) -> Verdict:
    """Ask the client one question about a file, the way Confirm document does."""
    return await LiteLLMClient().ask(
        model=model, prompt=PROMPT, content=PDF_QUESTION, output_type=Verdict, effort="low"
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


async def test_ask_sends_the_file_a_question_is_about(monkeypatch: pytest.MonkeyPatch) -> None:
    calls = answer_with(monkeypatch, '{"is_kyc": true}')

    await ask_about_a_pdf(ANTHROPIC_MODEL)

    assert calls[0].messages[1] == {"role": "user", "content": message_content(PDF_QUESTION)}


async def test_ask_never_calls_a_model_that_cannot_read_the_file(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    calls = answer_with(monkeypatch, '{"is_kyc": true}')

    with pytest.raises(AIError, match="doesn't read application/pdf files"):
        await ask_about_a_pdf(DEEPSEEK_MODEL)

    assert calls == []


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


def record_spans(monkeypatch: pytest.MonkeyPatch) -> InMemorySpanExporter:
    """Send the client's spans to memory, where a test can read them."""
    exporter = InMemorySpanExporter()
    provider = TracerProvider()
    provider.add_span_processor(SimpleSpanProcessor(exporter))
    monkeypatch.setattr(client, "tracer", provider.get_tracer("test"))
    return exporter


async def test_ask_traces_each_call_with_its_tokens_cost_and_outcome(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    answer_with(monkeypatch, "  \n", '{"is_kyc": true}')
    exporter = record_spans(monkeypatch)

    await ask_for_verdict(DEEPSEEK_MODEL)

    spans = exporter.get_finished_spans()
    attributes = [dict(span.attributes or {}) for span in spans]
    assert [span.name for span in spans] == [f"chat {DEEPSEEK_MODEL}", f"chat {DEEPSEEK_MODEL}"]
    assert [fields["casefile.outcome"] for fields in attributes] == ["empty", "answered"]
    assert [fields["casefile.retry"] for fields in attributes] == [0, 1]
    assert attributes[1]["casefile.prompt_version"] == "receive v3"
    assert attributes[1]["gen_ai.request.model"] == DEEPSEEK_MODEL
    assert attributes[1]["gen_ai.usage.input_tokens"] == USAGE.prompt_tokens
    assert attributes[1]["gen_ai.usage.output_tokens"] == USAGE.completion_tokens
    cost_usd = attributes[1]["casefile.cost_usd"]
    assert isinstance(cost_usd, float)
    assert cost_usd > 0


async def test_ask_logs_each_call_without_the_prompt_or_the_answer(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    answer_with(monkeypatch, '{"is_kyc": true}')

    with capture_logs() as logs:
        await ask_for_verdict(DEEPSEEK_MODEL)

    assert [entry["event"] for entry in logs] == ["ai.call_done"]
    assert logs[0]["model"] == DEEPSEEK_MODEL
    assert logs[0]["cost_usd"] > 0
    assert INSTRUCTIONS not in str(logs)
    assert "is_kyc" not in str(logs)


async def test_ask_records_the_cost_as_unknown_when_litellm_cannot_price_the_model(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    answer_with(monkeypatch, '{"is_kyc": true}')
    exporter = record_spans(monkeypatch)

    with capture_logs() as logs:
        verdict = await ask_for_verdict(UNPRICED_MODEL)

    assert verdict == Verdict(is_kyc=True)
    assert logs[0]["cost_usd"] is None
    assert "casefile.cost_usd" not in (exporter.get_finished_spans()[0].attributes or {})


def test_load_prompt_reads_the_version_from_the_first_line(tmp_path: Path) -> None:
    prompt_file = tmp_path / "prompt.md"
    prompt_file.write_text(f"<!-- version: {PROMPT.version} -->\n{INSTRUCTIONS}")

    prompt = load_prompt("receive", prompt_file)

    assert prompt.version == PROMPT.version
    assert prompt.instructions.endswith(INSTRUCTIONS)


def test_load_prompt_fails_when_the_first_line_gives_no_version(tmp_path: Path) -> None:
    prompt_file = tmp_path / "prompt.md"
    prompt_file.write_text("Say whether the request is about KYC.")

    with pytest.raises(ValueError, match="version"):
        load_prompt("receive", prompt_file)
