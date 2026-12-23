"""Extract facts' eval: read specimens with the real step, then print the score and the cost.

Offline only, never on live requests. Run it with `make eval`. Each case is one small model call
on one file from data/synthetic/, and one more when a quote isn't on its page.
"""

import asyncio
import logging
import sys
import time
from datetime import UTC, datetime
from pathlib import Path
from typing import Any

import litellm
from litellm.integrations.custom_logger import CustomLogger

from casefile.case import ContentType, Fact, UploadedDocument
from casefile.checker.extract_facts.main import extract_facts
from casefile.errors import AIError
from casefile.rules.rule import DocumentFact, DocumentType
from casefile.store import file_store
from casefile.store.file_store import LocalFileStore
from casefile.tracing import setup_logging
from evals.checker.extract_facts.score import (
    OTHER_PASS_RATE,
    STRICT_PASS_RATE,
    FactResult,
    FactsCase,
    passes,
    score_fact,
    share_right,
)

CASES_FILE = Path(__file__).parent / "cases.jsonl"

# The repository's data/synthetic/, four folders above this one. compose.yaml mounts it there.
SPECIMENS_FOLDER = Path(__file__).parents[4] / "data" / "synthetic"

# At most this many model calls at once, to stay well under the provider's rate limits.
MAX_PARALLEL_CALLS = 5

CONTENT_TYPES: dict[str, ContentType] = {".pdf": "application/pdf", ".jpg": "image/jpeg"}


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


async def run_case(case: FactsCase, limit: asyncio.Semaphore) -> list[FactResult]:
    """Read one file with the step, print each wrong fact, and score every one."""
    facts = await read_specimen(case, limit)
    results: list[FactResult] = []
    lines: list[str] = []

    for expected, fact in zip(case.facts, facts, strict=True):
        result = score_fact(case.kind, expected, fact)
        results.append(result)
        if not result.is_right:
            lines.append(f"       {expected.name}: expected {expected}\n         got {fact}")

    right = sum(result.is_right for result in results)
    print(f"{right}/{len(results)} right  {case.kind:<5} {case.file}")
    print("\n".join(lines), end="\n" if lines else "")
    return results


async def read_specimen(case: FactsCase, limit: asyncio.Semaphore) -> list[Fact]:
    """The step's facts for the case. No answer from the model counts as nothing found."""
    asked_for = [DocumentFact(name=fact.name, kind=fact.kind) for fact in case.facts]
    document_type = DocumentType(
        name="specimen", description=case.description, only_for=None, facts=asked_for
    )

    try:
        async with limit:
            return await extract_facts(upload_of(case), document_type)
    except AIError as error:
        print(f"       no usable answer: {error}")
        return [Fact(name=fact.name, kind=fact.kind, status="not_found") for fact in asked_for]


def upload_of(case: FactsCase) -> UploadedDocument:
    """The case's specimen, as if the customer had uploaded it and it was confirmed."""
    path = SPECIMENS_FOLDER / case.file
    return UploadedDocument(
        document_id="doc_eval",
        case_id="case_eval",
        type="specimen",
        file_name=path.name,
        file_path=case.file,
        content_type=CONTENT_TYPES[path.suffix],
        size_bytes=path.stat().st_size,
        page_count=1,
        uploaded_at=datetime.now(UTC),
        status="confirmed",
    )


async def main() -> int:
    """Run every case and print the score and the cost. Exit 1 if the eval does not pass."""
    costs = CostCounter()
    litellm.callbacks = [costs]

    # The eval prints its own score and cost: a log line for every model call would bury it.
    setup_logging(logging.WARNING)

    # The step reads each upload from the file store, so point it at the specimens.
    file_store.files = LocalFileStore(SPECIMENS_FOLDER)

    lines = CASES_FILE.read_text().splitlines()
    cases = [FactsCase.model_validate_json(line) for line in lines if line.strip()]
    limit = asyncio.Semaphore(MAX_PARALLEL_CALLS)

    started = time.perf_counter()
    scored = await asyncio.gather(*(run_case(case, limit) for case in cases))
    results = [result for case_results in scored for result in case_results]
    seconds = time.perf_counter() - started
    # LiteLLM reports costs in the background, just after each call returns. Give it a moment.
    await asyncio.sleep(1)

    strict = share_right(results, strict=True)
    others = share_right(results, strict=False)
    print(f"\nNever wrong: {strict:.0%} right (pass: {STRICT_PASS_RATE:.0%})")
    print(f"Others:      {others:.0%} right (pass: {OTHER_PASS_RATE:.0%})")
    print(f"Result: {'PASS' if passes(results) else 'FAIL'}")
    print(f"Cost:   ${costs.total:.4f}")
    print(f"Time:   {seconds:.0f}s for {len(cases)} files")
    return 0 if passes(results) else 1


if __name__ == "__main__":
    sys.exit(asyncio.run(main()))
