"""A stand-in for call_tavily: answers every call with a canned answer and records it. Free."""

from dataclasses import dataclass, field


@dataclass(frozen=True)
class TavilyCall:
    """One call the code sent: the Tavily tool, and its arguments."""

    tool: str
    arguments: dict[str, object]


@dataclass
class FakeTavily:
    """Answers every call with answer, as Tavily's MCP server would send it, and records each."""

    answer: dict[str, object]
    calls: list[TavilyCall] = field(default_factory=list[TavilyCall])

    async def __call__(self, tool: str, calls: list[dict[str, object]]) -> list[dict[str, object]]:
        """Record the calls, and return one canned answer for each, in order."""
        answers: list[dict[str, object]] = []

        for arguments in calls:
            self.calls.append(TavilyCall(tool=tool, arguments=arguments))
            answers.append(self.answer)

        return answers
