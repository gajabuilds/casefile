"""How step 6's eval is scored: five checks per case, the Complete check in the Flow 1 diagram.

All five are plain code: they compare requirement numbers, checks, values and word counts, so no AI
judge is needed.
- Valid: the model's last answer had no rule the guardrail rejected. The guardrail keeps the saved
  rules right either way; this measures the model.
- Found: every rule the case expects is drafted: a kept rule for its requirement, with one of the
  checks that fit it, and its value in range, such as 84 to 93 days for "three months".
- Skipped: a requirement no check can test, such as sanctions screening or a minimum age, gets no
  rule: the model doesn't force it into a check that tests something else.
- Asked: a document only some customers have, such as a residence permit, says who uploads it, and
  a document every customer has says nothing, so nobody is asked for one they can't have.
- Short: every kept rule's description, the line the admin reads, is at most DESCRIPTION_MAX_WORDS.
"""

from typing import Literal

from pydantic import BaseModel

from casefile.builder.draft_rules.main import CheckedRules, KeptRule
from casefile.rules.registry import Operator
from casefile.rules.rule import DocumentType, Rule

Check = Literal["valid", "found", "skipped", "asked", "short"]
CHECKS: list[Check] = ["valid", "found", "skipped", "asked", "short"]

# The share of the 7 cases that must pass each check: 6 of them, as the model is not perfectly
# repeatable.
PASS_RATES: dict[Check, float] = {
    "valid": 0.8,
    "found": 0.8,
    "skipped": 0.8,
    "asked": 0.8,
    "short": 0.8,
}

# The prompt asks for at most 12 words. A few more still fit two lines on screen, so the score
# allows them: it fails only a description that would run on.
DESCRIPTION_MAX_WORDS = 15


class CaseRequirement(BaseModel):
    """A requirement as step 4 would have listed it, and the area it is for."""

    area: str
    description: str
    quote: str
    url: str


class ExpectedRule(BaseModel):
    """A rule the case expects for one requirement: one of these checks, with its value in range."""

    requirement: str
    operators: list[Operator]
    max_age_days: tuple[int, int] | None = None
    tolerance_percent: tuple[float, float] | None = None


class DraftCase(BaseModel):
    """One eval case: a request, its requirements in area order, and the rules it expects."""

    name: str
    country: str
    customer: str
    product: str
    summary: str
    requirements: list[CaseRequirement]
    expected: list[ExpectedRule]
    # The numbers of the requirements no check can test, which must get no rule.
    skipped: list[str]
    # The numbers of the requirements for only some customers, whose documents must say which.
    for_some: list[str]


class CaseResult(BaseModel):
    """How one case scored on each check, and why it failed any."""

    name: str
    passed: dict[Check, bool]
    missing: list[str]
    unwanted: list[str]
    misasked: list[str]
    long: list[str]


def score_case(case: DraftCase, checked: CheckedRules, documents: list[DocumentType]) -> CaseResult:
    """Score one case's kept and rejected rules, and the documents they read, on the five checks."""
    missing = missing_rules(case, checked.kept)
    unwanted = forced_requirements(case, checked.kept)
    misasked = misasked_documents(case, checked.kept, documents)
    long = long_descriptions(checked.kept)

    passed: dict[Check, bool] = {
        "valid": checked.rejected == [],
        "found": missing == [],
        "skipped": unwanted == [],
        "asked": misasked == [],
        "short": long == [],
    }
    return CaseResult(
        name=case.name,
        passed=passed,
        missing=missing,
        unwanted=unwanted,
        misasked=misasked,
        long=long,
    )


def failed_case(case: DraftCase) -> CaseResult:
    """A case the model gave no usable answer for: it fails every check."""
    passed: dict[Check, bool] = dict.fromkeys(CHECKS, False)
    return CaseResult(name=case.name, passed=passed, missing=[], unwanted=[], misasked=[], long=[])


def missing_rules(case: DraftCase, kept: list[KeptRule]) -> list[str]:
    """Each expected rule no kept rule matches, described for the report."""
    missing: list[str] = []

    for expected in case.expected:
        if not is_drafted(expected, kept):
            checks = " or ".join(expected.operators)
            missing.append(f"{expected.requirement}: {checks}")

    return missing


def is_drafted(expected: ExpectedRule, kept: list[KeptRule]) -> bool:
    """Whether a kept rule checks the expected requirement with a fitting check and value."""
    for kept_rule in kept:
        is_for_it = kept_rule.number == expected.requirement
        if is_for_it and fits(expected, kept_rule.rule):
            return True

    return False


def fits(expected: ExpectedRule, rule: Rule) -> bool:
    """Whether the rule uses one of the expected checks, with its value in the expected range."""
    is_right_check = rule.operator in expected.operators
    is_right_age = is_within(rule.max_age_days, expected.max_age_days)
    is_right_tolerance = is_within(rule.tolerance_percent, expected.tolerance_percent)
    return is_right_check and is_right_age and is_right_tolerance


def is_within(value: float | None, bounds: tuple[float, float] | None) -> bool:
    """Whether the value lies in the bounds, both included. With no bounds, any value does."""
    if bounds is None:
        return True

    if value is None:
        return False

    low, high = bounds
    return low <= value <= high


def forced_requirements(case: DraftCase, kept: list[KeptRule]) -> list[str]:
    """Each requirement the case expects no rule for that got one, with that rule's check."""
    forced: list[str] = []

    for kept_rule in kept:
        is_skipped = kept_rule.number in case.skipped
        if is_skipped:
            forced.append(f"{kept_rule.number}: {kept_rule.rule.operator}, though no check fits")

    return forced


def misasked_documents(
    case: DraftCase, kept: list[KeptRule], documents: list[DocumentType]
) -> list[str]:
    """Each document asked of the wrong customers, going by the requirement its rule checks."""
    only_for = {document.name: document.only_for for document in documents}
    misasked: list[str] = []

    for kept_rule in kept:
        name = kept_rule.rule.document
        customers = only_for[name]
        is_for_some = kept_rule.number in case.for_some

        if is_for_some and customers is None:
            misasked.append(f"{kept_rule.number}: {name} is asked of every customer")
        if customers is not None and not is_for_some:
            misasked.append(f"{kept_rule.number}: {name} is asked only of {customers}")

    return misasked


def long_descriptions(kept: list[KeptRule]) -> list[str]:
    """Each kept rule's description longer than DESCRIPTION_MAX_WORDS."""
    long: list[str] = []

    for kept_rule in kept:
        description = kept_rule.rule.description
        if len(description.split()) > DESCRIPTION_MAX_WORDS:
            long.append(description)

    return long


def passes(results: list[CaseResult]) -> bool:
    """Whether every check passed in at least its pass rate's share of the cases."""
    return all(share_passed(results, check) >= PASS_RATES[check] for check in CHECKS)


def share_passed(results: list[CaseResult], check: Check) -> float:
    """The share of the cases that passed this check."""
    passed = sum(result.passed[check] for result in results)
    return passed / len(results)
