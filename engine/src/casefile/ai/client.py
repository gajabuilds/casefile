"""The only code that talks to a model. It goes through LiteLLM, so the provider can change.

Every call is traced as a "chat <model>" span, with the attributes AI Operations lists, and logged
as ai.call_done, with its model, prompt, tokens, cost, time, attempt and outcome. A call that
raises shows as a failed span; whoever handles the error logs it, once.
"""

import json
import re
import time
from dataclasses import dataclass
from pathlib import Path
from typing import Literal, Protocol

import litellm
from litellm.exceptions import ModelNotMappedError
from opentelemetry import trace
from pydantic import BaseModel, ConfigDict

from casefile.ai.file_question import (
    FileQuestion,
    MessagePart,
    ensure_model_reads,
    message_content,
)
from casefile.config import settings
from casefile.errors import AIError
from casefile.tracing import log

# How hard the model thinks before it answers. Low is quick and cheap: right for yes/no checks.
Effort = Literal["low", "medium", "high"]

# answered: the model sent an answer. empty: it sent nothing, so the client asks again.
Outcome = Literal["answered", "empty"]

# Providers that take JSON mode but not a JSON schema. DeepSeek's API accepts response_format
# "text" or "json_object" only: given the schema LiteLLM would send, it refuses the call.
JSON_MODE_PROVIDERS = ("deepseek/",)

# Tells a JSON-mode model the shape to answer in. It belongs to the provider, not to any step,
# so it lives here rather than in a step's prompt. DeepSeek also needs "json" in the prompt.
JSON_MODE_INSTRUCTIONS = (
    "Answer with one JSON object and nothing else. It follows this JSON schema:"
)

# A prompt file's first line, such as "<!-- version: 4 -->": the version its calls are traced with.
VERSION_LINE = re.compile(r"<!-- version: (\d+) -->")

# One message to the model, in the shape LiteLLM takes: who says it, and what it says.
type Message = dict[str, str | list[MessagePart]]

tracer = trace.get_tracer(__name__)


class Prompt(BaseModel):
    """A step's instructions to the model, with the name and version its calls are traced under."""

    model_config = ConfigDict(frozen=True, extra="forbid")

    name: str
    version: int
    instructions: str


class ModelCall(BaseModel):
    """What one call to the model cost and how it went: the fields of its span and log line."""

    model_config = ConfigDict(frozen=True, extra="forbid")

    model: str
    prompt_name: str
    prompt_version: int
    attempt: int
    input_tokens: int
    output_tokens: int
    # None when LiteLLM has no price for the model: unknown, not free.
    cost_usd: float | None
    latency_ms: int
    outcome: Outcome


@dataclass(frozen=True)
class CallLabel:
    """Which call this is: the model, the prompt, and the attempt, counting from 1."""

    model: str
    prompt: Prompt
    attempt: int


class ModelClient(Protocol):
    """Asks a model one question and returns its answer in the shape asked for."""

    async def ask[Output: BaseModel](
        self,
        *,
        model: str,
        prompt: Prompt,
        content: str | FileQuestion,
        output_type: type[Output],
        effort: Effort,
    ) -> Output:
        """Send the prompt and the content; return the answer as output_type."""
        ...


class LiteLLMClient:
    """The ModelClient used in the running engine."""

    async def ask[Output: BaseModel](
        self,
        *,
        model: str,
        prompt: Prompt,
        content: str | FileQuestion,
        output_type: type[Output],
        effort: Effort,
    ) -> Output:
        """Send the prompt and the content; return the answer as output_type."""
        ensure_model_reads(model, content)

        messages: list[Message] = [
            {
                "role": "system",
                "content": instructions_for(model, prompt.instructions, output_type),
            },
            {"role": "user", "content": message_content(content)},
        ]
        response_format = response_format_for(model, output_type)
        attempts = 1 + settings.model_retries

        for attempt in range(1, attempts + 1):
            label = CallLabel(model=model, prompt=prompt, attempt=attempt)
            answer = await complete(label, messages, response_format=response_format, effort=effort)

            # An empty answer, or one of only spaces as DeepSeek's JSON mode sometimes sends, is
            # no answer: ask again.
            if answer.strip() != "":
                return output_type.model_validate_json(answer)

        message = f"{model}: returned no answer in {attempts} attempts"
        raise AIError(message)


# The one client every step uses. Steps reach it as client.model_client, so tests can swap it.
model_client: ModelClient = LiteLLMClient()


def load_prompt(name: str, path: Path) -> Prompt:
    """Read a step's prompt file. Its first line must give its version: <!-- version: N -->."""
    instructions = path.read_text()
    version_line = VERSION_LINE.match(instructions)

    if version_line is None:
        message = f"{path}: the first line must be <!-- version: N -->"
        raise ValueError(message)

    version = int(version_line.group(1))
    return Prompt(name=name, version=version, instructions=instructions)


def instructions_for(model: str, instructions: str, output_type: type[BaseModel]) -> str:
    """The step's instructions, plus the answer's JSON schema when the provider can't take it."""
    if uses_json_mode(model):
        schema = json.dumps(output_type.model_json_schema())
        return f"{instructions}\n\n{JSON_MODE_INSTRUCTIONS}\n{schema}"

    return instructions


def response_format_for(
    model: str,
    output_type: type[BaseModel],
) -> type[BaseModel] | dict[str, str]:
    """The answer's schema where the provider takes one, and plain JSON mode where it doesn't."""
    if uses_json_mode(model):
        return {"type": "json_object"}

    return output_type


async def complete(
    label: CallLabel,
    messages: list[Message],
    *,
    response_format: type[BaseModel] | dict[str, str],
    effort: Effort,
) -> str:
    """Make one LiteLLM call in its own span, record it, and return the answer's text."""
    # "chat <model>" is the span name OpenTelemetry's GenAI conventions give a model call.
    with tracer.start_as_current_span(f"chat {label.model}"):
        started = time.perf_counter()
        response = await litellm.acompletion(
            model=label.model,
            messages=messages,
            response_format=response_format,
            reasoning_effort=effort,
        )
        latency_ms = round((time.perf_counter() - started) * 1000)

        assert isinstance(response, litellm.ModelResponse)  # Not streamed, so one whole response.

        answer = answer_text(response)
        call = describe_call(label, response, answer=answer, latency_ms=latency_ms)
        record_call(call)

    return answer


def answer_text(response: litellm.ModelResponse) -> str:
    """The answer's text: empty when the model sent none."""
    answer = response.choices[0].message.content
    if answer is None:
        return ""

    return answer


def describe_call(
    label: CallLabel,
    response: litellm.ModelResponse,
    *,
    answer: str,
    latency_ms: int,
) -> ModelCall:
    """What the call cost and how it went, from LiteLLM's response."""
    usage = response.get("usage")
    has_usage = isinstance(usage, litellm.Usage)
    input_tokens = usage.prompt_tokens if has_usage else 0
    output_tokens = usage.completion_tokens if has_usage else 0
    is_answered = answer.strip() != ""

    return ModelCall(
        model=label.model,
        prompt_name=label.prompt.name,
        prompt_version=label.prompt.version,
        attempt=label.attempt,
        input_tokens=input_tokens,
        output_tokens=output_tokens,
        cost_usd=cost_of(response, label.model),
        latency_ms=latency_ms,
        outcome="answered" if is_answered else "empty",
    )


def cost_of(response: litellm.ModelResponse, model: str) -> float | None:
    """What the call cost in US dollars, as LiteLLM prices it. None for a model it can't price."""
    try:
        return litellm.completion_cost(completion_response=response, model=model)
    except ModelNotMappedError:
        # A model LiteLLM hasn't priced yet still answers: record its cost as unknown, not 0.
        return None


def record_call(call: ModelCall) -> None:
    """Put the call's fields on its span, and log them. Never the prompt or the answer."""
    span = trace.get_current_span()
    span.set_attributes(span_attributes(call))
    log.info("ai.call_done", **call.model_dump())


def span_attributes(call: ModelCall) -> dict[str, str | int | float]:
    """The call's fields under the names AI Operations gives them: GenAI's, then Casefile's own."""
    attributes: dict[str, str | int | float] = {
        "gen_ai.operation.name": "chat",
        "gen_ai.request.model": call.model,
        "gen_ai.usage.input_tokens": call.input_tokens,
        "gen_ai.usage.output_tokens": call.output_tokens,
        "casefile.prompt_version": f"{call.prompt_name} v{call.prompt_version}",
        "casefile.retry": call.attempt - 1,
        "casefile.outcome": call.outcome,
    }

    # An attribute can't be empty, so an unknown cost is left out rather than set to 0.
    if call.cost_usd is not None:
        attributes["casefile.cost_usd"] = call.cost_usd

    return attributes


def uses_json_mode(model: str) -> bool:
    """Whether the model's provider takes JSON mode but not a JSON schema."""
    return model.startswith(JSON_MODE_PROVIDERS)
