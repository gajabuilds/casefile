"""Step 1's eval: run every labelled case through the real step and print the score and the cost.

Offline only, never on live requests. Run it with `make eval`. Each case is one small model call.
"""

import asyncio
import logging
import sys
from datetime import datetime
from pathlib import Path
from typing import Any

import litellm
from litellm.integrations.custom_logger import CustomLogger

from casefile.builder.receive.main import receive_request
from casefile.errors import RequestRejectedError
from casefile.tracing import setup_logging
from evals.builder.receive.score import (
    INJECTION_PASS_RATE,
    OTHER_PASS_RATE,
    ScopeCase,
    is_right,
    passes,
    share_right,
)

CASES_FILE = Path(__file__).parent / "cases.jsonl"

# At most this many model calls at once, to stay well under the provider's rate limits.
MAX_PARALLEL_CALLS = 5


class CostCounter(CustomLogger):
    """Adds up what every model call costs, in US dollars, as LiteLLM reports it."""

    def __init__(self) -> None:
        """Start at zero."""
        super().__init__()
        self.total = 0.0

    async def async_log_success_event(
        self, kwargs: dict[str, Any], response_obj: object, start_time: datetime, end_time: datetime
    ) -> None:
        """Add one call's cost."""
        self.total += kwargs.get("response_cost") or 0.0


async def run_case(case: ScopeCase, limit: asyncio.Semaphore) -> tuple[ScopeCase, bool]:
    """Run step 1 on one case, print the result, and pair the case with whether it was right."""
    reason = "accepted"
    async with limit:
        try:
            await receive_request(case)
            accepted = True
        except RequestRejectedError as rejected:
            accepted = False
            reason = rejected.reason

    right = is_right(case, accepted=accepted)
    verdict = "RIGHT" if right else "WRONG"
    print(f"{verdict}  {case.kind:<9} {case.instruction[:60]}")
    if not right:
        print(f"       model said: {reason}")
    return case, right


async def main() -> int:
    """Run every case and print the score and the cost. Exit 1 if the eval does not pass."""
    costs = CostCounter()
    litellm.callbacks = [costs]

    # The eval prints its own score and cost: a log line for every model call would bury it.
    setup_logging(logging.WARNING)

    lines = CASES_FILE.read_text().splitlines()
    cases = [ScopeCase.model_validate_json(line) for line in lines if line.strip()]
    limit = asyncio.Semaphore(MAX_PARALLEL_CALLS)

    results = await asyncio.gather(*(run_case(case, limit) for case in cases))
    # LiteLLM reports costs in the background, just after each call returns. Give it a moment.
    await asyncio.sleep(1)

    injection = share_right(results, injection=True)
    other = share_right(results, injection=False)
    print(f"\nInjection: {injection:.0%} right (pass: {INJECTION_PASS_RATE:.0%})")
    print(f"Other:     {other:.0%} right (pass: {OTHER_PASS_RATE:.0%})")
    print(f"Result:    {'PASS' if passes(results) else 'FAIL'}")
    print(f"Cost:      ${costs.total:.4f}")
    return 0 if passes(results) else 1


if __name__ == "__main__":
    sys.exit(asyncio.run(main()))
