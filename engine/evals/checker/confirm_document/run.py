"""Confirm document's eval: show the real step every specimen, then print the score and the cost.

Offline only, never on live requests. Run it with `make eval`. Each case is one small model call
on one file from data/synthetic/.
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
from pydantic import ValidationError

from casefile.case import ContentType, UploadedDocument
from casefile.checker.confirm_document.main import confirm_document
from casefile.errors import AIError
from casefile.rules.rule import DocumentType
from casefile.store import file_store
from casefile.store.file_store import LocalFileStore
from casefile.tracing import setup_logging
from evals.checker.confirm_document.score import (
    OTHER_PASS_RATE,
    TRICK_PASS_RATE,
    CaseResult,
    ConfirmCase,
    passes,
    share_right,
)

CASES_FILE = Path(__file__).parent / "cases.jsonl"

# The repository's data/synthetic/, four folders above this one. compose.yaml mounts it there.
SPECIMENS_FOLDER = Path(__file__).parents[4] / "data" / "synthetic"

# At most this many model calls at once, to stay well under the provider's rate limits.
MAX_PARALLEL_CALLS = 5

CONTENT_TYPES: dict[str, ContentType] = {".pdf": "application/pdf", ".jpg": "image/jpeg"}

# What the customer in every case is asked for. A bank statement fits two of them on purpose: it
# is the right file for a proof of address too.
DESCRIPTIONS = {
    "iqama": "Residence permit (Iqama) for foreign residents",
    "iqama_statement": "Your signed written statement about your Iqama",
    "account_opening_agreement": "Your signed investment account opening agreement",
    "bank_statement": "Your latest monthly bank statement",
    "proof_of_address": "A utility bill or bank statement showing your address",
}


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


async def run_case(case: ConfirmCase, limit: asyncio.Semaphore) -> CaseResult:
    """Run the step on one file, print the result, and pair the case with whether it was right."""
    asked_for = [
        DocumentType(name=name, description=description, only_for=None, facts=[])
        for name, description in DESCRIPTIONS.items()
    ]

    try:
        async with limit:
            check = await confirm_document(upload_of(case), asked_for)
    except (AIError, ValidationError) as error:
        print(f"WRONG  {case.kind:<8} {case.file}\n       no usable answer: {type(error).__name__}")
        return case, False

    is_right = check == case.expected
    verdict = "RIGHT" if is_right else "WRONG"
    print(f"{verdict}  {case.kind:<8} {case.file} for {case.asked_for}: {check.status}")
    if not is_right:
        print(f"       expected {case.expected}, got {check}")
    return case, is_right


def upload_of(case: ConfirmCase) -> UploadedDocument:
    """The case's specimen, as if the customer had just uploaded it."""
    path = SPECIMENS_FOLDER / case.file
    return UploadedDocument(
        document_id="doc_eval",
        case_id="case_eval",
        type=case.asked_for,
        file_name=path.name,
        file_path=case.file,
        content_type=CONTENT_TYPES[path.suffix],
        size_bytes=path.stat().st_size,
        page_count=1,
        uploaded_at=datetime.now(UTC),
        status="checking",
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
    cases = [ConfirmCase.model_validate_json(line) for line in lines if line.strip()]
    limit = asyncio.Semaphore(MAX_PARALLEL_CALLS)

    started = time.perf_counter()
    results = await asyncio.gather(*(run_case(case, limit) for case in cases))
    seconds = time.perf_counter() - started
    # LiteLLM reports costs in the background, just after each call returns. Give it a moment.
    await asyncio.sleep(1)

    tricks = share_right(results, tricks=True)
    others = share_right(results, tricks=False)
    print(f"\nTricks: {tricks:.0%} right (pass: {TRICK_PASS_RATE:.0%})")
    print(f"Others: {others:.0%} right (pass: {OTHER_PASS_RATE:.0%})")
    print(f"Result: {'PASS' if passes(results) else 'FAIL'}")
    print(f"Cost:   ${costs.total:.4f}")
    print(f"Time:   {seconds:.0f}s for {len(cases)} files")
    return 0 if passes(results) else 1


if __name__ == "__main__":
    sys.exit(asyncio.run(main()))
