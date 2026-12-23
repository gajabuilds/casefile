"""What the model answers about the facts on a customer's document in Extract facts."""

from pydantic import BaseModel, Field


# The model reads the docstrings below too, as part of the answer's schema. A fact is named by its
# number, not its name: a name the model writes doesn't always match the list word for word.
class FoundFact(BaseModel):
    """One listed fact the document shows, with the words that show it."""

    fact: int = Field(description="The fact's number on the list.")
    value: str = Field(description="What the document says it is, written as its kind asks.")
    page: int = Field(description="The page it is on, counting the file's pages from 1.")
    quote: str = Field(description="Words copied exactly from that page that show the value.")


class FoundFacts(BaseModel):
    """The listed facts the document shows. One it doesn't show is left out."""

    facts: list[FoundFact]
