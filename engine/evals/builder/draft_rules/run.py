"""Step 6's eval: draft every case's rules through the real step, score them, print the cost.

Offline only, never on live requests. Run it with `make eval`. Each case is one model call (mid
model) on a short list of made-up requirements, or two when a rule doesn't fit its check and the
step asks again. Some requirements fit a check, and some fit none, such as sanctions screening.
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

from casefile.builder.draft_rules.main import CheckedRules, ask_until_rules_fit, check_rules
from casefile.builder.reflect.main import number_requirements
from casefile.builder.reflect.schema import NumberedRequirement
from casefile.errors import AIError
from casefile.pipeline import Intent, Requirement, Research, ResearchArea
from casefile.tracing import setup_logging
from evals.builder.draft_rules.score import (
    CHECKS,
    PASS_RATES,
    CaseResult,
    DraftCase,
    failed_case,
    passes,
    score_case,
    share_passed,
)

CASES_FILE = Path(__file__).parent / "cases.jsonl"

# At most this many cases at once, to stay well under the provider's rate limits.
MAX_PARALLEL_CALLS = 3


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


async def run_case(case: DraftCase, limit: asyncio.Semaphore) -> CaseResult:
    """Draft one case's rules through the step, score them, and print the case."""
    research = research_of(case)
    numbered = number_requirements(research)
    ensure_numbered_as_listed(case, numbered)

    try:
        async with limit:
            draft = await ask_until_rules_fit(research, numbered)
    except (AIError, ValidationError) as error:
        print(f"FAIL  {case.name}\n      the model gave no usable answer: {type(error).__name__}")
        return failed_case(case)

    checked = check_rules(draft, numbered)
    result = score_case(case, checked, draft.documents)
    print_case(result, checked)
    return result


def research_of(case: DraftCase) -> Research:
    """The case's requirements as step 5 would have left them: grouped into their areas."""
    intent = Intent(
        country=case.country,
        customer=case.customer,
        product=case.product,
        documents=[],
        summary=case.summary,
    )
    requirements_by_area: dict[str, list[Requirement]] = {}

    for listed in case.requirements:
        requirement = Requirement(
            description=listed.description, quote=listed.quote, url=listed.url
        )
        requirements_by_area.setdefault(listed.area, []).append(requirement)

    areas: list[ResearchArea] = []
    for area, requirements in requirements_by_area.items():
        reason = f"The rules require {area} checks."
        areas.append(ResearchArea(area=area, reason=reason, sources=[], requirements=requirements))

    return Research(intent=intent, areas=areas)


def ensure_numbered_as_listed(case: DraftCase, numbered: list[NumberedRequirement]) -> None:
    """Raise ValueError unless the step numbers the requirements in the order the case lists them.

    A case's expected rules name requirements by number, so the order must match.
    """
    listed = [requirement.description for requirement in case.requirements]
    numbered_order = [entry.requirement.description for entry in numbered]

    if listed != numbered_order:
        message = f"case {case.name}: list its requirements area by area"
        raise ValueError(message)


def print_case(result: CaseResult, checked: CheckedRules) -> None:
    """Print one line per case, then why it failed any check."""
    marks = "  ".join(f"{check} {'pass' if result.passed[check] else 'FAIL'}" for check in CHECKS)
    kept = len(checked.kept)
    rejected = len(checked.rejected)
    print(f"{result.name:<22} {marks}   {kept} kept, {rejected} rejected")

    for rule in checked.rejected:
        print(f"      rejected {rule.rule_id} ({rule.requirement}): {'; '.join(rule.problems)}")
    for expected in result.missing:
        print(f"      missing: {expected}")
    for forced in result.unwanted:
        print(f"      unwanted: {forced}")
    for document in result.misasked:
        print(f"      wrong customers: {document}")
    for description in result.long:
        print(f'      long: "{description}"')


def print_report(results: list[CaseResult]) -> None:
    """Print the share of cases that passed each check, against its pass rate, and the result."""
    print()
    for check in CHECKS:
        passed = sum(result.passed[check] for result in results)
        print(f"{check:<8} {passed}/{len(results)}   needs {PASS_RATES[check]:.0%}")

    print(f"\nResult: {'PASS' if passes(results) else 'FAIL'}")


async def main() -> int:
    """Run every case and print the score, the cost and the time. Exit 1 if the eval fails."""
    costs = CostCounter()
    litellm.callbacks = [costs]

    # The eval prints its own score and cost: a log line for every model call would bury it.
    setup_logging(logging.WARNING)

    lines = CASES_FILE.read_text().splitlines()
    cases = [DraftCase.model_validate_json(line) for line in lines if line.strip()]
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
    print(f"Time:   {seconds:.0f}s for {len(cases)} cases")
    return 0 if passes(results) else 1


if __name__ == "__main__":
    sys.exit(asyncio.run(main()))
