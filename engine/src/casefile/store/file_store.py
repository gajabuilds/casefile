"""Keeps files in a folder on disk: the saved copy of each regulation page, and each upload.

A system that plugs in can swap the folder for object storage behind FileStore.
"""

import asyncio
from hashlib import sha256
from pathlib import Path
from typing import Protocol
from uuid import uuid4

from casefile.case import ContentType
from casefile.config import settings

FILE_ENDINGS: dict[ContentType, str] = {
    "application/pdf": "pdf",
    "image/jpeg": "jpg",
    "image/png": "png",
}


class FileStore(Protocol):
    """Saves and reads files by their path inside the store."""

    async def save_text(self, path: str, text: str) -> None:
        """Save text as a file at path, replacing any file already there."""
        ...

    async def read_text(self, path: str) -> str:
        """Return the text of the file at path. Raises FileNotFoundError when there is none."""
        ...

    async def save_bytes(self, path: str, content: bytes) -> None:
        """Save content as a file at path, replacing any file already there."""
        ...

    async def read_bytes(self, path: str) -> bytes:
        """Return the content of the file at path. Raises FileNotFoundError when there is none."""
        ...


class LocalFileStore:
    """The FileStore the running engine uses: a folder on disk."""

    def __init__(self, root: Path) -> None:
        """Keep every file under root."""
        self.root = root

    async def save_text(self, path: str, text: str) -> None:
        """Save text as a UTF-8 file at path under the root, making its folders as needed."""
        await self.save_bytes(path, text.encode("utf-8"))

    async def read_text(self, path: str) -> str:
        """Return the UTF-8 text of the file at path under the root."""
        file_path = self.root / path

        # Reading blocks too, and a saved page can be a few hundred kilobytes.
        return await asyncio.to_thread(file_path.read_text, encoding="utf-8")

    async def save_bytes(self, path: str, content: bytes) -> None:
        """Save content as a file at path under the root, making its folders as needed."""
        file_path = self.root / path

        # Writing a file blocks, so it runs in a thread and the engine keeps answering requests.
        await asyncio.to_thread(write_file, file_path, content)

    async def read_bytes(self, path: str) -> bytes:
        """Return the content of the file at path under the root."""
        file_path = self.root / path

        # Reading blocks too, and an upload can be several megabytes.
        return await asyncio.to_thread(file_path.read_bytes)


def page_copy_path(pipeline_id: str, url: str) -> str:
    """Where a page's saved copy lives: in the pipeline's folder, named by its link's hash.

    The hash makes a safe file name from any link, and the same link always gets the same file.
    """
    link_hash = sha256(url.encode()).hexdigest()
    return f"pages/{pipeline_id}/{link_hash}.txt"


def upload_path(case_id: str, content_type: ContentType) -> str:
    """A new place for a customer's upload, in their case's folder.

    The name is ours, never the customer's, so theirs can't point outside the folder, and a
    replaced file isn't overwritten.
    """
    return f"uploads/{case_id}/{uuid4().hex}.{FILE_ENDINGS[content_type]}"


def write_file(file_path: Path, content: bytes) -> None:
    """Write content to file_path, making its folders first."""
    file_path.parent.mkdir(parents=True, exist_ok=True)
    file_path.write_bytes(content)


# The one file store every step uses. Steps reach it as file_store.files, so tests can swap it.
files: FileStore = LocalFileStore(settings.file_store_path)
