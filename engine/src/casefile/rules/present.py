"""The present check: a document shows a fact, such as the customer's source of income."""


def is_present(value: str | None) -> bool:
    """Whether the fact has a value: None means it wasn't found on the document."""
    return value is not None
