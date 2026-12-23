"""A stand-in for the model: returns canned answers and records every question. Costs nothing."""

import asyncio
from dataclasses import dataclass, field

from pydantic import BaseModel

from casefile.ai.client import Effort, Prompt
from casefile.ai.file_question import FileQuestion


@dataclass
class Question:
    """One question the code asked the model."""

    model: str
    prompt: Prompt
    # The words sent, and the whole question when it is about a file.
    content: str
    effort: Effort
    about_file: FileQuestion | None = None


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
        content: str | FileQuestion,
        output_type: type[Output],
        effort: Effort,
    ) -> Output:
        """Record the question and return the next answer as output_type."""
        if isinstance(content, FileQuestion):
            question = Question(model, prompt, content.text, effort, about_file=content)
        else:
            question = Question(model, prompt, content, effort)

        self.questions.append(question)

        if self.is_hanging:
            await asyncio.Event().wait()

        if self.error is not None:
            raise self.error

        answer = self.answers.pop(0)
        return output_type.model_validate(answer.model_dump())
