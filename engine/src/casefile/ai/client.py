"""The only code that talks to a model. It goes through LiteLLM, so the provider can change."""

from typing import Literal, Protocol

import litellm
from pydantic import BaseModel

# How hard the model thinks before it answers. Low is quick and cheap: right for yes/no checks.
Effort = Literal["low", "medium", "high"]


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
        response = await litellm.acompletion(
            model=model,
            messages=[
                {"role": "system", "content": instructions},
                {"role": "user", "content": content},
            ],
            response_format=output_type,
            reasoning_effort=effort,
        )

        assert isinstance(response, litellm.ModelResponse)  # Not streamed, so one whole response.

        answer = response.choices[0].message.content
        if answer is None:
            message = f"{model}: returned no answer"
            raise ValueError(message)

        return output_type.model_validate_json(answer)


# The one client every step uses. Steps reach it as client.model_client, so tests can swap it.
model_client: ModelClient = LiteLLMClient()
