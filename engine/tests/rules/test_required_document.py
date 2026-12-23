"""Tests for the required_document check."""

from casefile.rules.required_document import is_uploaded


def test_passes_when_the_document_is_among_those_uploaded() -> None:
    assert is_uploaded("passport", ["utility_bill", "passport"])


def test_fails_when_only_other_documents_were_uploaded() -> None:
    assert not is_uploaded("passport", ["utility_bill"])


def test_fails_when_nothing_was_uploaded() -> None:
    assert not is_uploaded("passport", [])
