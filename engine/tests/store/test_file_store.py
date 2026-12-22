"""Tests for the file store: saving text files in a folder on disk."""

from pathlib import Path

from casefile.store.file_store import LocalFileStore

PATH = "pages/pip_test/page.txt"
TEXT = "Account Opening Rules. Banks shall verify the identity of every customer."


async def test_save_text_saves_the_file_in_its_folders_under_the_root(tmp_path: Path) -> None:
    store = LocalFileStore(tmp_path)

    await store.save_text(PATH, TEXT)

    assert (tmp_path / PATH).read_text(encoding="utf-8") == TEXT


async def test_save_text_replaces_a_file_already_there(tmp_path: Path) -> None:
    store = LocalFileStore(tmp_path)
    await store.save_text(PATH, "An older copy of the page.")

    await store.save_text(PATH, TEXT)

    assert (tmp_path / PATH).read_text(encoding="utf-8") == TEXT


async def test_save_text_keeps_text_in_any_language(tmp_path: Path) -> None:
    store = LocalFileStore(tmp_path)
    arabic = "قواعد فتح الحسابات البنكية"

    await store.save_text(PATH, arabic)

    assert (tmp_path / PATH).read_text(encoding="utf-8") == arabic
