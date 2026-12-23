"""Step 3, Extract facts: read the facts the rules need from one of the customer's documents.

A small AI call looks at the file and copies each fact, such as an expiry date, with its page and
the exact words that show it. The rules that judge the facts are the step after this one.

Guardrails, in plain code:
- Quote exists: the value is in its quote, and the quote is on its page (evidence.py). The model is
  asked again for the facts that fail, told why, up to facts_retries times. One still not proven
  counts as not found, so a fact the model made up never reaches a rule.
- A photo or a scan has no text for code to look in. Its facts are kept, marked unverified.
"""

import asyncio
from pathlib import Path

from pydantic import BaseModel, ConfigDict, ValidationError

from casefile.ai import client
from casefile.ai.client import load_prompt
from casefile.ai.file_question import FileQuestion
from casefile.case import ContentType, Fact, UploadedDocument
from casefile.checker.customer_file import read_file, read_page_texts
from casefile.checker.extract_facts.evidence import is_on_page, problem_with
from casefile.checker.extract_facts.schema import FoundFact, FoundFacts
from casefile.config import settings
from casefile.errors import AIError
from casefile.rules.rule import DocumentFact, DocumentType
from casefile.tracing import log

PROMPT = load_prompt("extract_facts", Path(__file__).parent / "prompt.md")


class OpenFile(BaseModel):
    """A customer's file, ready to read: for the model, and each page's text for code."""

    model_config = ConfigDict(frozen=True, extra="forbid")

    # What the document is, in the pipeline's words, such as "Residence permit (Iqama)".
    description: str
    content: bytes
    content_type: ContentType
    page_texts: list[str]


class Doubt(BaseModel):
    """A fact the model read that the document doesn't prove, and why."""

    asked: DocumentFact
    problem: str


class Reading(BaseModel):
    """What one answer from the model gave: the facts to keep, and the ones to ask again."""

    kept: list[Fact]
    doubts: list[Doubt]


async def extract_facts(document: UploadedDocument, document_type: DocumentType) -> list[Fact]:
    """Read every fact the rules need from the document, in the order the pipeline lists them.

    A fact the document doesn't show comes back as not_found. Raises AIError when the model
    gives no answer.
    """
    if not document_type.facts:
        return []

    file = await open_file(document, document_type)
    reading = await read_facts(file, document_type.facts, doubts=[])
    kept = reading.kept

    for _ in range(settings.facts_retries):
        if not reading.doubts:
            break

        doubted = [doubt.asked for doubt in reading.doubts]
        reading = await read_facts(file, doubted, doubts=reading.doubts)
        kept = [*kept, *reading.kept]

    facts = [kept_or_not_found(asked, kept) for asked in document_type.facts]
    log_reading(document.document_id, facts, dropped=len(reading.doubts))
    return facts


async def open_file(document: UploadedDocument, document_type: DocumentType) -> OpenFile:
    """The customer's file, and the text of each of its pages."""
    content = await read_file(document)

    return OpenFile(
        description=document_type.description,
        content=content,
        content_type=document.content_type,
        page_texts=await read_page_texts(document, content),
    )


async def read_facts(
    file: OpenFile, asked_for: list[DocumentFact], *, doubts: list[Doubt]
) -> Reading:
    """Ask the model for these facts once, and sort its answer into proven facts and doubts."""
    question = FileQuestion(
        text=describe_facts(file.description, asked_for, doubts),
        file=file.content,
        content_type=file.content_type,
    )
    answer = await ask_about_file(question)
    reading = Reading(kept=[], doubts=[])

    for number, asked in enumerate(asked_for, start=1):
        found = first_with_number(answer.facts, number)
        # The model left the fact out: the document doesn't show it, so there is nothing to doubt.
        if found is None:
            continue

        problem = problem_with(found, asked.kind, file.page_texts)
        if problem is None:
            reading.kept.append(to_fact(asked, found, file.page_texts))
        else:
            reading.doubts.append(Doubt(asked=asked, problem=problem))

    return reading


def describe_facts(description: str, asked_for: list[DocumentFact], doubts: list[Doubt]) -> str:
    """The question's words: what the document is, and the numbered facts to find on it.

    On a retry, also why each fact's last answer didn't prove it.
    """
    lines = [
        f"{number}. {asked.name} ({asked.kind})" for number, asked in enumerate(asked_for, start=1)
    ]
    fact_list = "\n".join(lines)
    text = f"The document: {description}\n\nThe facts to find:\n{fact_list}"

    if not doubts:
        return text

    problems = "\n".join(f"- {doubt.asked.name}: {doubt.problem}" for doubt in doubts)
    return (
        f"{text}\n\nYour last answer for these facts wasn't proven by the document:\n{problems}\n"
        "Look again. Leave out a fact the document doesn't show."
    )


async def ask_about_file(question: FileQuestion) -> FoundFacts:
    """The facts the model finds in the file. AIError when no usable answer comes in time."""
    try:
        async with asyncio.timeout(settings.facts_timeout_seconds):
            return await client.model_client.ask(
                model=settings.model_small,
                prompt=PROMPT,
                content=question,
                output_type=FoundFacts,
                effort="low",
            )
    except TimeoutError as error:
        message = f"extract facts: no answer within {settings.facts_timeout_seconds} seconds"
        raise AIError(message) from error
    except ValidationError:
        # The original error quotes the answer, which holds the customer's data, and errors are
        # logged. "from None" leaves it out of the traceback too.
        message = "extract facts: the answer didn't fit its schema"
        raise AIError(message) from None


def first_with_number(found_facts: list[FoundFact], number: int) -> FoundFact | None:
    """The model's first answer for the fact with this number, or None when it left it out."""
    for found in found_facts:
        if found.fact == number:
            return found

    return None


def to_fact(asked: DocumentFact, found: FoundFact, page_texts: list[str]) -> Fact:
    """A proven fact: verified when code found its quote, unverified on a photo or a scan."""
    status = "verified" if is_on_page(found, page_texts) else "unverified"

    return Fact(
        name=asked.name,
        kind=asked.kind,
        status=status,
        value=found.value,
        page=found.page,
        quote=found.quote,
    )


def kept_or_not_found(asked: DocumentFact, kept: list[Fact]) -> Fact:
    """The fact as it was read, or not_found when the document doesn't prove it."""
    for fact in kept:
        if fact.name == asked.name:
            return fact

    return Fact(name=asked.name, kind=asked.kind, status="not_found")


def log_reading(document_id: str, facts: list[Fact], *, dropped: int) -> None:
    """Log how many facts were read, never which or what they say: they are personal data."""
    statuses = [fact.status for fact in facts]
    log.info(
        "checker.extract_done",
        document_id=document_id,
        verified=statuses.count("verified"),
        unverified=statuses.count("unverified"),
        not_found=statuses.count("not_found"),
        # Read, but not proven by the document even when asked again. They count as not found.
        dropped=dropped,
    )
