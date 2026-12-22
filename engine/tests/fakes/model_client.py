"""A stand-in for the model: returns canned answers and records every question. Costs nothing."""

import asyncio
from dataclasses import dataclass, field

from pydantic import BaseModel

from casefile.ai.client import Effort, Prompt


@dataclass
class Question:
    """One question the code asked the model."""

    model: str
    prompt: Prompt
    content: str
    effort: Effort


@dataclass
class FakeModelClient:
    """Answers each question with the next canned answer, in order."""

    answers: list[BaseModel]
    questions: list[Question] = field(default_factory=list[Question])
    # When true, no question is ever answered, like a model that hangs.
    is_hanging: bool = False
    # When set, every question raises it, like a model that fails after its retries.
    error: Exception | None = None

    async def ask[Output: BaseModel](
        self,
        *,
        model: str,
        prompt: Prompt,
        content: str,
        output_type: type[Output],
        effort: Effort,
    ) -> Output:
        """Record the question and return the next answer as output_type."""
        self.questions.append(Question(model, prompt, content, effort))

        if self.is_hanging:
            await asyncio.Event().wait()

        if self.error is not None:
            raise self.error

        answer = self.answers.pop(0)
        return output_type.model_validate(answer.model_dump())
