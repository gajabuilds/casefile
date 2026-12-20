"""A stand-in for the model: returns canned answers and records every question. Costs nothing."""

from dataclasses import dataclass, field

from pydantic import BaseModel

from casefile.ai.client import Effort


@dataclass
class Question:
    """One question the code asked the model."""

    model: str
    instructions: str
    content: str
    effort: Effort


@dataclass
class FakeModelClient:
    """Answers each question with the next canned answer, in order."""

    answers: list[BaseModel]
    questions: list[Question] = field(default_factory=list[Question])

    async def ask[Output: BaseModel](
        self,
        *,
        model: str,
        instructions: str,
        content: str,
        output_type: type[Output],
        effort: Effort,
    ) -> Output:
        """Record the question and return the next answer as output_type."""
        self.questions.append(Question(model, instructions, content, effort))
        answer = self.answers.pop(0)
        return output_type.model_validate(answer.model_dump())
