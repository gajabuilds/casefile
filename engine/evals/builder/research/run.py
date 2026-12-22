"""Step 2's eval: research every case for real, judge the research, print the score and the cost.

Offline only, never on live requests. Run it with `make eval`. Each case plans RUNS times for the
Stable check (mid model, no search), then researches once for real: one more plan, its Tavily
searches and the pick (mid model). The large model then judges that research.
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

from casefile.ai.tools import web_search
from casefile.ai.tools.web_search import SearchResult, WebSearchClient
from casefile.builder.research.main import plan_searches, research_sources
from casefile.builder.research.schema import SearchPlan
from casefile.errors import AIError, SearchError
from casefile.pipeline import Research
from casefile.tracing import setup_logging
from evals.builder.research.score import (
    CHECKS,
    PASS_RATE,
    RUNS,
    CaseResult,
    Check,
    Judgement,
    ResearchCase,
    fixed_intent,
    is_stable,
    judge,
    passes,
    share_passed,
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


class SearchCounter:
    """Counts the web searches, one Tavily credit each, and passes them on to the real client."""

    def __init__(self, client: WebSearchClient) -> None:
        """Start at zero."""
        self.client = client
        self.total = 0

    async def search(self, queries: list[str], *, sites: list[str]) -> list[SearchResult]:
        """Count the searches, then run them on the same sites."""
        self.total += len(queries)
        return await self.client.search(queries, sites=sites)


async def run_case(case: ResearchCase, limit: asyncio.Semaphore) -> CaseResult:
    """Plan one case RUNS times, research it once, judge it, and print which checks it passed."""
    try:
        plans = await asyncio.gather(*(plan_once(case, limit) for _ in range(RUNS)))
        research = await research_once(case, limit)
    except (AIError, SearchError) as error:
        print(f"FAIL  {case.kind:<16} {case.instruction[:60]}\n      {error}")
        return CaseResult(kind=case.kind, passed=dict.fromkeys(CHECKS, False))

    async with limit:
        judgement = await judge(case, research)

    # Research keeps an area it found no page for, empty, for the admin to see. The judge would
    # pass an empty area's pages, as there are none, so code fails authority for it here.
    empty_areas = [area.area for area in research.areas if area.sources == []]
    passed: dict[Check, bool] = {
        "stable": is_stable(plans),
        "faithful": judgement.faithful,
        "areas": judgement.areas,
        "authority": judgement.authority and empty_areas == [],
    }
    print_case(case, passed, judgement, plans)

    if empty_areas:
        print(f"      no official page: {', '.join(empty_areas)}")

    return CaseResult(kind=case.kind, passed=passed)


async def plan_once(case: ResearchCase, limit: asyncio.Semaphore) -> SearchPlan:
    """Run step 2's plan once on the case: one model call, no search."""
    async with limit:
        return await plan_searches(case)


async def research_once(case: ResearchCase, limit: asyncio.Semaphore) -> Research:
    """Run the whole of step 2 once on the case: plan, search and pick."""
    async with limit:
        return await research_sources(case)


def print_case(
    case: ResearchCase, passed: dict[Check, bool], judgement: Judgement, plans: list[SearchPlan]
) -> None:
    """Print one line per case, then the reason for every check it failed."""
    marks = "  ".join(f"{check} {'pass' if passed[check] else 'FAIL'}" for check in CHECKS)
    print(f"{case.kind:<16} {marks}   {case.instruction[:50]}")

    if not passed["stable"]:
        intents = {str(fixed_intent(plan)) for plan in plans}
        print(f"      runs disagree: {' | '.join(sorted(intents))}")
    if not passed["faithful"]:
        print(f"      judge: {judgement.faithful_reason}")
    if not passed["areas"]:
        print(f"      judge: {judgement.areas_reason}")
    if not passed["authority"]:
        print(f"      judge: {judgement.authority_reason}")


def print_report(results: list[CaseResult]) -> None:
    """Print how many cases passed each check, per kind and in all, and the result."""
    kinds = list(dict.fromkeys(result.kind for result in results))
    header = "".join(f"{check:<10}" for check in CHECKS)
    print(f"\n{'kind':<17}{header}")

    for kind in kinds:
        picked = [result for result in results if result.kind == kind]
        print_row(kind, picked)
    print_row("all", results)

    shares = "  ".join(f"{check} {share_passed(results, check):.0%}" for check in CHECKS)
    print(f"\nEach check needs {PASS_RATE:.0%}: {shares}")
    print(f"Result: {'PASS' if passes(results) else 'FAIL'}")


def print_row(label: str, results: list[CaseResult]) -> None:
    """Print one row: cases passed out of cases, for each check."""
    cells = ""
    for check in CHECKS:
        passed = sum(result.passed[check] for result in results)
        cells += f"{f'{passed}/{len(results)}':<10}"
    print(f"{label:<17}{cells}")


async def main() -> int:
    """Run every case and print the score, the cost and the time. Exit 1 if the eval fails."""
    costs = CostCounter()
    litellm.callbacks = [costs]

    # The eval prints its own score and cost: a log line for every model call would bury it.
    setup_logging(logging.WARNING)
    searches = SearchCounter(web_search.search_client)
    web_search.search_client = searches

    lines = CASES_FILE.read_text().splitlines()
    cases = [ResearchCase.model_validate_json(line) for line in lines if line.strip()]
    limit = asyncio.Semaphore(MAX_PARALLEL_CALLS)

    started = time.perf_counter()
    results = await asyncio.gather(*(run_case(case, limit) for case in cases))
    seconds = time.perf_counter() - started
    # LiteLLM reports costs in the background, just after each call returns. Give it a moment.
    await asyncio.sleep(1)

    print_report(results)
    print(f"Cost:   ${costs.total:.4f} for the model calls")
    print(f"Search: {searches.total} Tavily searches, one credit each")
    print(f"Time:   {seconds:.0f}s for {len(cases)} cases, {RUNS} plans and 1 research each")
    return 0 if passes(results) else 1


if __name__ == "__main__":
    sys.exit(asyncio.run(main()))
