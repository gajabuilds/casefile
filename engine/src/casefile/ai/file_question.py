"""A question about a file, a PDF or a photo, and how the model is sent both.

The model reads the file itself, so nothing here pulls its text out first. Claude's API gives the
model a picture of each PDF page beside the page's text, so a scan with no text in it works too.
"""

from base64 import b64encode

from litellm.utils import supports_pdf_input, supports_vision
from pydantic import BaseModel, ConfigDict

from casefile.case import ContentType
from casefile.errors import AIError

# One part of a message, the file or the text, in the shape LiteLLM takes.
type MessagePart = dict[str, str | dict[str, str]]


class FileQuestion(BaseModel):
    """What to ask, and the file to look at."""

    model_config = ConfigDict(frozen=True, extra="forbid")

    text: str
    file: bytes
    content_type: ContentType


def message_content(content: str | FileQuestion) -> str | list[MessagePart]:
    """What the message says: the text, after the file when the question is about one."""
    if isinstance(content, str):
        return content

    # The file goes first: Claude's docs say it reads a file best before the question about it.
    return [file_part(content), {"type": "text", "text": content.text}]


def file_part(question: FileQuestion) -> MessagePart:
    """The file inside the message, as base64 text."""
    encoded = b64encode(question.file).decode()
    data_url = f"data:{question.content_type};base64,{encoded}"

    if question.content_type == "application/pdf":
        return {"type": "file", "file": {"file_data": data_url}}

    return {"type": "image_url", "image_url": {"url": data_url}}


def ensure_model_reads(model: str, content: str | FileQuestion) -> None:
    """Raise AIError when the question is about a kind of file the model doesn't read.

    DeepSeek takes no PDF, for one. Without this, a model could answer about a file it never saw.
    """
    if isinstance(content, str):
        return

    is_pdf = content.content_type == "application/pdf"
    is_read = supports_pdf_input(model) if is_pdf else supports_vision(model)

    if not is_read:
        message = f"{model}: it doesn't read {content.content_type} files"
        raise AIError(message)
