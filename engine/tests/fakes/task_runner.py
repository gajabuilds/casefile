"""A stand-in for FastAPI's BackgroundTasks: keeps the work, so a test runs it when it chooses."""

from collections.abc import Awaitable, Callable
from dataclasses import dataclass, field
from functools import partial


@dataclass
class FakeTaskRunner:
    """Records each task instead of running it. run_tasks() runs them, in order."""

    tasks: list[Callable[[], Awaitable[None]]] = field(
        default_factory=list[Callable[[], Awaitable[None]]]
    )

    def add_task[**Params](
        self,
        func: Callable[Params, Awaitable[None]],
        *args: Params.args,
        **kwargs: Params.kwargs,
    ) -> None:
        """Keep the task, to run later."""
        self.tasks.append(partial(func, *args, **kwargs))

    async def run_tasks(self) -> None:
        """Run every task kept so far, in the order they were added."""
        for task in self.tasks:
            await task()
