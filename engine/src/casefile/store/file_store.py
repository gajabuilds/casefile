"""Keeps files in a folder on disk: today, the saved copy of each regulation page.

A system that plugs in can swap the folder for object storage behind FileStore.
"""

import asyncio
from pathlib import Path
from typing import Protocol

from casefile.config import settings


class FileStore(Protocol):
    """Saves files by their path inside the store."""

    async def save_text(self, path: str, text: str) -> None:
        """Save text as a file at path, replacing any file already there."""
        ...


class LocalFileStore:
    """The FileStore the running engine uses: a folder on disk."""

    def __init__(self, root: Path) -> None:
        """Keep every file under root."""
        self.root = root

    async def save_text(self, path: str, text: str) -> None:
        """Save text as a UTF-8 file at path under the root, making its folders as needed."""
        file_path = self.root / path

        # Writing a file blocks, so it runs in a thread and the engine keeps answering requests.
        await asyncio.to_thread(write_text_file, file_path, text)


def write_text_file(file_path: Path, text: str) -> None:
    """Write text to file_path, making its folders first."""
    file_path.parent.mkdir(parents=True, exist_ok=True)
    file_path.write_text(text, encoding="utf-8")


# The one file store every step uses. Steps reach it as file_store.files, so tests can swap it.
files: FileStore = LocalFileStore(settings.file_store_path)
