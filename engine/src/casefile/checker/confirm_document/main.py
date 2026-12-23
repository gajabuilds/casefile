"""Step 2, Confirm document: is the file the document we asked for, and can it be read?

A small AI call looks at the file and picks from fixed answers. Plain code turns them into one
result, so a file that says "accept me" has no way to speak to the customer. The document's facts,
such as its expiry date, aren't read here: that is the step after this one.
"""

import asyncio
from pathlib import Path

from casefile.ai import client
from casefile.ai.client import load_prompt
from casefile.ai.file_question import FileQuestion
from casefile.case import DocumentCheck, UploadedDocument
from casefile.checker.confirm_document.schema import DocumentVerdict
from casefile.checker.customer_file import read_file
from casefile.config import settings
from casefile.errors import AIError
from casefile.rules.rule import DocumentType
from casefile.tracing import log

PROMPT = load_prompt("confirm_document", Path(__file__).parent / "prompt.md")


async def confirm_document(
    document: UploadedDocument, asked_for: list[DocumentType]
) -> DocumentCheck:
    """Look at the customer's file, and say whether it is the document we asked for."""
    question = FileQuestion(
        text=describe_what_we_asked_for(document.type, asked_for),
        file=await read_file(document),
        content_type=document.content_type,
    )
    verdict = await ask_about_file(question)
    check = result_of(verdict, document.type, asked_for)

    log.info("checker.confirm_done", document_id=document.document_id, status=check.status)
    return check


def describe_what_we_asked_for(document_type: str, asked_for: list[DocumentType]) -> str:
    """The question's words: the document asked for, and the customer's whole list, numbered."""
    documents = [
        f"{number}. {document.name}: {document.description}"
        for number, document in enumerate(asked_for, start=1)
    ]
    document_list = "\n".join(documents)

    return f"Document asked for: {document_type}\n\nThis customer's documents:\n{document_list}"


async def ask_about_file(question: FileQuestion) -> DocumentVerdict:
    """The model's answers about the file. AIError when none comes in time."""
    try:
        async with asyncio.timeout(settings.confirm_timeout_seconds):
            return await client.model_client.ask(
                model=settings.model_small,
                prompt=PROMPT,
                content=question,
                output_type=DocumentVerdict,
                effort="low",
            )
    except TimeoutError as error:
        message = f"confirm document: no answer within {settings.confirm_timeout_seconds} seconds"
        raise AIError(message) from error


def result_of(
    verdict: DocumentVerdict, document_type: str, asked_for: list[DocumentType]
) -> DocumentCheck:
    """One result from the model's answers: the first problem the customer has to fix, if any."""
    if not verdict.is_readable:
        return DocumentCheck(status="unreadable")

    if not verdict.is_right_document:
        looks_like = other_document(verdict.looks_like, document_type, asked_for)
        return DocumentCheck(status="wrong_document", looks_like=looks_like)

    if not verdict.is_complete:
        return DocumentCheck(status="incomplete")

    return DocumentCheck(status="confirmed")


def other_document(number: int, document_type: str, asked_for: list[DocumentType]) -> str | None:
    """The name of the listed document with this number, if it is another one than we asked for.

    None for 0, a number that isn't on the list, or the document asked for: the model just said
    the file isn't that one.
    """
    is_on_the_list = 1 <= number <= len(asked_for)
    if not is_on_the_list:
        return None

    name = asked_for[number - 1].name
    return None if name == document_type else name
