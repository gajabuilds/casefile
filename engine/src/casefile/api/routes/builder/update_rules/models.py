"""What the admin sends to edit a pipeline's drafted rules, and what comes back."""

from pydantic import BaseModel, ConfigDict, Field
from pydantic.alias_generators import to_camel

from casefile.pipeline import RuleSet

REQUEST_CONFIG = ConfigDict(
    alias_generator=to_camel,
    populate_by_name=True,
    extra="forbid",
    str_strip_whitespace=True,
)


class EditedRule(BaseModel):
    """One rule the admin keeps, by its id, with its number: null for a check that takes none."""

    model_config = REQUEST_CONFIG

    rule_id: str
    max_age_days: int | None = None
    tolerance_percent: float | None = None


class EditedDocument(BaseModel):
    """Which customers upload one document, by its name: null when every customer does."""

    model_config = REQUEST_CONFIG

    name: str
    only_for: str | None = Field(default=None, min_length=1)


class UpdateRulesRequest(BaseModel):
    """The admin's edits: the rules they keep, and which customers upload each document.

    Only ids, names and numbers are sent. A rule keeps its own check and quote on the engine, so
    the browser can't change the evidence. A rule left out is removed; a document left out keeps
    the customers it has.
    """

    model_config = REQUEST_CONFIG

    rules: list[EditedRule] = Field(min_length=1)
    documents: list[EditedDocument]


class UpdateRulesResponse(RuleSet):
    """The rules as saved with the admin's edits, still waiting for them to approve."""
