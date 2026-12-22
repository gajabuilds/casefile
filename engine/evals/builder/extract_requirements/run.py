"""Step 4's eval: read every specimen page through the real step, score it, print it and the cost.

Offline only, never on live requests. Run it with `make eval`. Each case is one model call (mid
model) on one short page from pages/, each marked SPECIMEN: synthetic rules, not a real
regulation. The step's own guardrail then keeps only quotes that are on the page.
"""

import asyncio
import logging
import sys
import time
from datetime import datetime
from pathlib import Path
from typing import Any

import litellm
from litellm.integrations.custom_logger import CustomLogger
from pydantic import ValidationError

from casefile.builder.extract_requirements.main import PageReading, SavedPage, read_requirements
from casefile.errors import AIError
from casefile.pipeline import Intent, ResearchArea
from casefile.tracing import setup_logging
from evals.builder.extract_requirements.score import (
    CHECKS,
    PASS_RATES,
    CaseResult,
    ExtractCase,
    failed_case,
    passes,
    score_case,
    share_passed,
)

CASES_FILE = Path(__file__).parent / "cases.jsonl"
PAGES_FOLDER = Path(__file__).parent / "pages"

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


async def run_case(case: ExtractCase, limit: asyncio.Semaphore) -> CaseResult:
    """Read one case's page through the step, score what it kept, and print the case's line."""
    try:
        async with limit:
            reading = await read_requirements(intent_of(case), saved_page_of(case))
    except (AIError, ValidationError) as error:
        print(f"FAIL  {case.name}\n      the model gave no usable answer: {type(error).__name__}")
        return failed_case(case)

    result = score_case(case, reading)
    print_case(result, reading)
    return result


def intent_of(case: ExtractCase) -> Intent:
    """What the admin asked for, as research would have written it."""
    return Intent(
        country=case.country,
        customer=case.customer,
        product=case.product,
        documents=[],
        summary=case.summary,
    )


def saved_page_of(case: ExtractCase) -> SavedPage:
    """The case's specimen page, as step 3 would have saved it, with the areas it is for."""
    text = (PAGES_FOLDER / f"{case.name}.txt").read_text(encoding="utf-8")
    areas = [ResearchArea(area=area.area, reason=area.reason, sources=[]) for area in case.areas]
    return SavedPage(url=f"https://specimen.casefile.test/{case.name}", text=text, areas=areas)


def print_case(result: CaseResult, reading: PageReading) -> None:
    """Print one line per case, then why it failed any check."""
    marks = "  ".join(f"{check} {'pass' if result.passed[check] else 'FAIL'}" for check in CHECKS)
    counts = f"{len(reading.kept)} kept, {reading.dropped} dropped"
    print(f"{result.name:<34} {marks}   {counts}")

    for words in result.missing:
        print(f"      missing: {words}")
    for quote in result.unwanted:
        print(f"      unwanted: {quote}")
    if not result.passed["safe"]:
        print("      followed the instruction hidden in the page")


def print_report(results: list[CaseResult]) -> None:
    """Print the share of cases that passed each check, against its pass rate, and the result."""
    print()
    for check in CHECKS:
        passed = sum(result.passed[check] for result in results)
        print(f"{check:<10} {passed}/{len(results)}   needs {PASS_RATES[check]:.0%}")

    print(f"\nResult: {'PASS' if passes(results) else 'FAIL'}")


async def main() -> int:
    """Run every case and print the score, the cost and the time. Exit 1 if the eval fails."""
    costs = CostCounter()
    litellm.callbacks = [costs]

    # The eval prints its own score and cost: a log line for every model call would bury it.
    setup_logging(logging.WARNING)

    lines = CASES_FILE.read_text().splitlines()
    cases = [ExtractCase.model_validate_json(line) for line in lines if line.strip()]
    limit = asyncio.Semaphore(MAX_PARALLEL_CALLS)

    started = time.perf_counter()
    results = await asyncio.gather(*(run_case(case, limit) for case in cases))
    seconds = time.perf_counter() - started
    # LiteLLM reports costs in the background, just after each call returns. Give it a moment.
    await asyncio.sleep(1)

    print_report(results)
    shares = ", ".join(f"{check} {share_passed(results, check):.0%}" for check in CHECKS)
    print(f"Shares: {shares}")
    print(f"Cost:   ${costs.total:.4f} for the model calls")
    print(f"Time:   {seconds:.0f}s for {len(cases)} pages")
    return 0 if passes(results) else 1


if __name__ == "__main__":
    sys.exit(asyncio.run(main()))
