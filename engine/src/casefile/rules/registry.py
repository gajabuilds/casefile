"""The checks a rule can use, and what each one reads from a customer's documents.

Each check's code is a pure function that comes with the checker, one module per check. This lists
only their names and needs, so a drafted rule is validated before any customer document exists.
"""

from typing import Literal

from pydantic import BaseModel, ConfigDict

# The checks, as the Data Design's operator table lists them.
Operator = Literal[
    "required_document",
    "not_expired",
    "max_age",
    "matches_across",
    "within_tolerance",
    "present",
]

# What a fact on a document holds: a date to check its age, a number to compare, or text.
FactKind = Literal["date", "number", "text"]

# The value a check takes besides its fact: how old a date may be, or how far two numbers differ.
ValueName = Literal["max_age_days", "tolerance_percent"]

ANY_KIND: list[FactKind] = ["date", "number", "text"]


class OperatorNeeds(BaseModel):
    """What one check reads: a fact of some kinds, maybe a second fact to compare, and a value."""

    model_config = ConfigDict(frozen=True, extra="forbid")

    # The kinds of fact it reads on its document. Empty: it reads the document itself, not a fact.
    fact_kinds: list[FactKind]
    # Whether it compares that fact with a fact on another document.
    is_compared: bool
    # The value it takes, or None when it takes none.
    value: ValueName | None


OPERATORS: dict[Operator, OperatorNeeds] = {
    # A document of this type was uploaded, such as a passport.
    "required_document": OperatorNeeds(fact_kinds=[], is_compared=False, value=None),
    # A date is still in the future, such as a passport's expiry date.
    "not_expired": OperatorNeeds(fact_kinds=["date"], is_compared=False, value=None),
    # A date is recent enough, such as a utility bill issued in the last 90 days.
    "max_age": OperatorNeeds(fact_kinds=["date"], is_compared=False, value="max_age_days"),
    # A fact is the same on two documents, such as the name on the passport and on the bill.
    "matches_across": OperatorNeeds(fact_kinds=ANY_KIND, is_compared=True, value=None),
    # Two numbers are close enough, such as a payslip's salary and the salary a statement shows.
    "within_tolerance": OperatorNeeds(
        fact_kinds=["number"],
        is_compared=True,
        value="tolerance_percent",
    ),
    # A fact exists on a document, such as a note explaining a large deposit.
    "present": OperatorNeeds(fact_kinds=ANY_KIND, is_compared=False, value=None),
}
