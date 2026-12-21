"""The only code that talks to a model. It goes through LiteLLM, so the provider can change."""

import json
from typing import Literal, Protocol

import litellm
from pydantic import BaseModel

from casefile.config import settings
from casefile.errors import AIError

# How hard the model thinks before it answers. Low is quick and cheap: right for yes/no checks.
Effort = Literal["low", "medium", "high"]

# Providers that take JSON mode but not a JSON schema. DeepSeek's API accepts response_format
# "text" or "json_object" only: given the schema LiteLLM would send, it refuses the call.
JSON_MODE_PROVIDERS = ("deepseek/",)

# Tells a JSON-mode model the shape to answer in. It belongs to the provider, not to any step,
# so it lives here rather than in a step's prompt. DeepSeek also needs "json" in the prompt.
JSON_MODE_INSTRUCTIONS = (
    "Answer with one JSON object and nothing else. It follows this JSON schema:"
)


class ModelClient(Protocol):
    """Asks a model one question and returns its answer in the shape asked for."""

    async def ask[Output: BaseModel](
        self,
        *,
        model: str,
        instructions: str,
        content: str,
        output_type: type[Output],
        effort: Effort,
    ) -> Output:
        """Send the instructions and the content; return the answer as output_type."""
        ...


class LiteLLMClient:
    """The ModelClient used in the running engine."""

    async def ask[Output: BaseModel](
        self,
        *,
        model: str,
        instructions: str,
        content: str,
        output_type: type[Output],
        effort: Effort,
    ) -> Output:
        """Send the instructions and the content; return the answer as output_type."""
        messages = [
            {"role": "system", "content": instructions_for(model, instructions, output_type)},
            {"role": "user", "content": content},
        ]
        response_format = response_format_for(model, output_type)
        attempts = 1 + settings.model_retries

        for _ in range(attempts):
            answer = await complete(model, messages, response_format=response_format, effort=effort)

            # An empty answer, or one of only spaces as DeepSeek's JSON mode sometimes sends, is
            # no answer: ask again.
            if answer.strip() != "":
                return output_type.model_validate_json(answer)

        message = f"{model}: returned no answer in {attempts} attempts"
        raise AIError(message)


# The one client every step uses. Steps reach it as client.model_client, so tests can swap it.
model_client: ModelClient = LiteLLMClient()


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
    model: str,
    messages: list[dict[str, str]],
    *,
    response_format: type[BaseModel] | dict[str, str],
    effort: Effort,
) -> str:
    """Make one LiteLLM call and return the answer's text: empty when the model sent none."""
    response = await litellm.acompletion(
        model=model,
        messages=messages,
        response_format=response_format,
        reasoning_effort=effort,
    )

    assert isinstance(response, litellm.ModelResponse)  # Not streamed, so one whole response.

    answer = response.choices[0].message.content
    if answer is None:
        return ""

    return answer


def uses_json_mode(model: str) -> bool:
    """Whether the model's provider takes JSON mode but not a JSON schema."""
    return model.startswith(JSON_MODE_PROVIDERS)
