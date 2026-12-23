"""Tests for a question about a file: how it is sent, and which models can take it."""

from base64 import b64encode

import pytest

from casefile.ai.file_question import FileQuestion, ensure_model_reads, message_content
from casefile.case import ContentType
from casefile.errors import AIError

ANTHROPIC_MODEL = "anthropic/claude-haiku-5-5"
DEEPSEEK_MODEL = "deepseek/deepseek-flash"
FILE = b"%PDF-1.7 specimen"
ENCODED_FILE = b64encode(FILE).decode()


def make_question(content_type: ContentType) -> FileQuestion:
    """A question about the specimen file, as this kind of file."""
    return FileQuestion(text="Which document is it?", file=FILE, content_type=content_type)


def test_message_content_leaves_a_question_without_a_file_as_it_is() -> None:
    assert message_content("Is it about KYC?") == "Is it about KYC?"


def test_message_content_sends_a_pdf_as_a_file_before_the_question() -> None:
    content = message_content(make_question("application/pdf"))

    assert content == [
        {"type": "file", "file": {"file_data": f"data:application/pdf;base64,{ENCODED_FILE}"}},
        {"type": "text", "text": "Which document is it?"},
    ]


@pytest.mark.parametrize("content_type", ["image/jpeg", "image/png"])
def test_message_content_sends_a_photo_as_an_image_before_the_question(
    content_type: ContentType,
) -> None:
    content = message_content(make_question(content_type))

    assert content == [
        {
            "type": "image_url",
            "image_url": {"url": f"data:{content_type};base64,{ENCODED_FILE}"},
        },
        {"type": "text", "text": "Which document is it?"},
    ]


@pytest.mark.parametrize("content_type", ["application/pdf", "image/jpeg", "image/png"])
def test_ensure_model_reads_accepts_every_kind_of_file_for_claude(
    content_type: ContentType,
) -> None:
    ensure_model_reads(ANTHROPIC_MODEL, make_question(content_type))


def test_ensure_model_reads_refuses_a_pdf_for_a_model_that_takes_none() -> None:
    with pytest.raises(AIError, match="doesn't read application/pdf files"):
        ensure_model_reads(DEEPSEEK_MODEL, make_question("application/pdf"))


def test_ensure_model_reads_accepts_a_question_without_a_file_for_any_model() -> None:
    ensure_model_reads(DEEPSEEK_MODEL, "Is it about KYC?")
