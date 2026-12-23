"""What a person reads for a finding: one short sentence, from fixed words. No AI writes them.

The customer and the admin read the same sentence, so it says what is so, not what to do about it.
"""

import re
from datetime import date

from casefile.case import FindingStatus
from casefile.rules.rule import Rule

# The word "id" in a name such as "national id", which reads as "ID".
ID_WORD = re.compile(r"\bid\b")


def describe_finding(rule: Rule, status: FindingStatus, value: str | None) -> str:
    """The finding in one sentence. The value is what the rule's fact says, None when not found."""
    if status == "review":
        return describe_missing(rule, value)

    if status == "pass":
        return describe_pass(rule, value or "")

    return describe_problem(rule, value or "")


def describe_missing(rule: Rule, value: str | None) -> str:
    """Which fact the check needed and nobody found."""
    is_first_missing = value is None
    missing = first_fact(rule) if is_first_missing else compared_fact(rule)
    return f"We couldn't find {missing}."


def describe_pass(rule: Rule, value: str) -> str:
    """What the documents show, when they do what the rule asks."""
    document = in_words(rule.document)

    match rule.operator:
        case "required_document":
            return f"The {document} was uploaded."
        case "not_expired":
            return f"The {document} is valid until {day_in_words(value)}."
        case "max_age":
            return f"The {document} is dated {day_in_words(value)}, so it is recent enough."
        case "matches_across":
            return sentence(f"{first_fact(rule)} matches {compared_fact(rule)}.")
        case "within_tolerance":
            allowed = f"within {rule.tolerance_percent:g}% of"
            return sentence(f"{first_fact(rule)} is {allowed} {compared_fact(rule)}.")
        case "present":
            return f"We found {first_fact(rule)}."


def describe_problem(rule: Rule, value: str) -> str:
    """What is wrong, when the documents don't do what the rule asks."""
    document = in_words(rule.document)

    match rule.operator:
        case "required_document":
            return f"The {document} wasn't uploaded."
        case "not_expired":
            return f"The {document} expired on {day_in_words(value)}."
        case "max_age":
            limit = f"it must be from the last {rule.max_age_days} days"
            return f"The {document} is dated {day_in_words(value)}, and {limit}."
        case "matches_across":
            return sentence(f"{first_fact(rule)} doesn't match {compared_fact(rule)}.")
        case "within_tolerance":
            limit = f"more than {rule.tolerance_percent:g}% away from"
            return sentence(f"{first_fact(rule)} is {limit} {compared_fact(rule)}.")
        case "present":
            return f"We couldn't find {first_fact(rule)}."


def first_fact(rule: Rule) -> str:
    """The fact the rule reads, such as "the full name on the passport"."""
    return f"the {in_words(rule.fact)} on the {in_words(rule.document)}"


def compared_fact(rule: Rule) -> str:
    """The fact the rule compares it with, such as "the full name on the utility bill"."""
    return f"the {in_words(rule.compare_fact)} on the {in_words(rule.compare_document)}"


def in_words(name: str | None) -> str:
    """A name from the rule set as a person reads it: "national_id" becomes "national ID"."""
    words = (name or "").replace("_", " ")
    return ID_WORD.sub("ID", words)


def day_in_words(value: str) -> str:
    """A date as a person reads it: 2025-11-30 becomes "30 Nov 2025"."""
    day = date.fromisoformat(value)
    return f"{day.day} {day:%b %Y}"


def sentence(text: str) -> str:
    """The text with its first letter as a capital. The rest stays as it is, such as "ID"."""
    return f"{text[0].upper()}{text[1:]}"
