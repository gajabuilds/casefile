"""The required_document check: the customer uploaded a document of this type."""


def is_uploaded(document_type: str, uploaded_types: list[str]) -> bool:
    """Whether the document is among the ones uploaded, by its name, such as "passport"."""
    return document_type in uploaded_types
