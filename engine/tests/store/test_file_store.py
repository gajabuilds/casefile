"""Tests for the file store: saving and reading files in a folder on disk."""

from pathlib import Path

import pytest

from casefile.store.file_store import LocalFileStore, page_copy_path, upload_path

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


async def test_read_text_returns_the_text_saved_at_the_path(tmp_path: Path) -> None:
    store = LocalFileStore(tmp_path)
    await store.save_text(PATH, TEXT)

    text = await store.read_text(PATH)

    assert text == TEXT


async def test_read_text_raises_when_no_file_is_saved_at_the_path(tmp_path: Path) -> None:
    store = LocalFileStore(tmp_path)

    with pytest.raises(FileNotFoundError):
        await store.read_text(PATH)


def test_page_copy_path_gives_the_same_link_the_same_file_in_its_pipelines_folder() -> None:
    url = "https://rulebook.sama.gov.sa/en/identity"

    first = page_copy_path("pip_one", url)

    assert first == page_copy_path("pip_one", url)
    assert first.startswith("pages/pip_one/")
    assert page_copy_path("pip_two", url).startswith("pages/pip_two/")


async def test_save_bytes_saves_the_file_unchanged_in_its_folders(tmp_path: Path) -> None:
    store = LocalFileStore(tmp_path)
    content = b"%PDF-1.7\r\n\x00\xff"

    await store.save_bytes("uploads/case_test/file.pdf", content)

    assert (tmp_path / "uploads/case_test/file.pdf").read_bytes() == content


async def test_read_bytes_returns_the_file_unchanged(tmp_path: Path) -> None:
    store = LocalFileStore(tmp_path)
    content = b"%PDF-1.7\r\n\x00\xff"
    await store.save_bytes("uploads/case_test/file.pdf", content)

    assert await store.read_bytes("uploads/case_test/file.pdf") == content


async def test_read_bytes_raises_when_no_file_is_saved_at_the_path(tmp_path: Path) -> None:
    store = LocalFileStore(tmp_path)

    with pytest.raises(FileNotFoundError):
        await store.read_bytes("uploads/case_test/file.pdf")


def test_upload_path_gives_every_upload_its_own_file_in_its_cases_folder() -> None:
    first = upload_path("case_one", "application/pdf")
    second = upload_path("case_one", "application/pdf")

    assert first != second
    assert first.startswith("uploads/case_one/")
    assert first.endswith(".pdf")
    assert upload_path("case_one", "image/jpeg").endswith(".jpg")
