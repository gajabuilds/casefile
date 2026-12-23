"""What the model answers about a customer's file in Confirm document."""

from pydantic import BaseModel, Field


# Only choices and a number, never words: a file that hides instructions has no way to put text in
# front of the customer. This is a comment because the model reads the docstring below, as part of
# the answer's schema.
class DocumentVerdict(BaseModel):
    """What the customer's file is, and whether it can be used."""

    is_readable: bool = Field(description="Whether a person can read the file's main details.")
    is_right_document: bool = Field(description="Whether the file is the document asked for.")
    is_complete: bool = Field(description="Whether no page, and no part of a page, is missing.")
    # A number, not a name: a name the model writes doesn't always match the list word for word.
    looks_like: int = Field(
        description="The number of the listed document the file is. 0 when it is none of them."
    )
