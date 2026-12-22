"""How step 5's eval is scored: five checks per case, the Useful flags check in the Flow 1 diagram.

All five are plain code: they compare requirement numbers, areas and word counts, so no AI judge is
needed.
- Found: every problem the case plants is flagged: a kept flag of the same kind names every
  requirement the case expects, and maybe more, such as two receipts rules in one flag. A missing
  problem names no requirement: it is found when a kept missing flag goes where the case expects,
  its area, or the whole research when the case expects no area.
- Precise: nothing else is flagged: every kept flag shares a requirement with a planted problem of
  its kind, or for missing, its place. Requirements that add to each other, or a stricter rule for a
  narrower case, are not conflicts, and a clean list gets no flag at all.
- Grounded: the guardrail dropped nothing: every flag named requirements that exist, and every
  conflict named two or more. The guardrail keeps the notes right either way; this measures the
  model.
- Fixable: every kept not_what_the_page_says flag names one requirement and gives its rewrite, so
  code can fix it instead of asking the admin.
- Short: every kept flag's note, the line the admin reads first, is at most NOTE_MAX_WORDS words.
"""

from typing import Literal

from pydantic import BaseModel

from casefile.builder.reflect.fixes import has_one_rewrite
from casefile.builder.reflect.schema import Flag, FlagKind

Check = Literal["found", "precise", "grounded", "fixable", "short"]
CHECKS: list[Check] = ["found", "precise", "grounded", "fixable", "short"]

# The share of the 13 cases that must pass each check: 11 of them, as the model is not perfectly
# repeatable.
PASS_RATES: dict[Check, float] = {
    "found": 0.8,
    "precise": 0.8,
    "grounded": 0.8,
    "fixable": 0.8,
    "short": 0.8,
}

# The prompt asks for at most 12 words. A few more still fit two lines on screen, so the score
# allows them: it fails only a note that would run on.
NOTE_MAX_WORDS = 15


class CaseRequirement(BaseModel):
    """A requirement as step 4 would have listed it, and the area it is for."""

    area: str
    description: str
    quote: str
    url: str


class PlantedFlag(BaseModel):
    """A problem the case plants: its kind and the numbers of the requirements it is about.

    A missing problem names no requirement, and the area it goes on, or none for the whole research.
    """

    kind: FlagKind
    requirements: list[str]
    area: str | None = None


class ReflectCase(BaseModel):
    """One list of requirements, the request they are for, and the problems planted in it.

    Requirements are listed area by area, so they are numbered R1, R2 and on in the order given,
    as step 5 numbers them. Their descriptions are unique within a case.
    """

    name: str
    country: str
    customer: str
    product: str
    summary: str
    requirements: list[CaseRequirement]
    # Empty for a clean list: it should get no flag.
    expected: list[PlantedFlag]


class KeptFlag(BaseModel):
    """A flag the guardrail kept: the numbers of the requirements it names, and the area it went on.

    The area matters only for a missing flag: None when it went on the whole research.
    """

    kind: FlagKind
    requirements: list[str]
    area: str | None
    # What the admin would read, printed for an unwanted flag so a person can judge it.
    note: str


class CaseResult(BaseModel):
    """Which checks one case passed, and what made one fail."""

    name: str
    passed: dict[Check, bool]
    # The planted problems no kept flag names.
    missing: list[str]
    # The kept flags no planted problem accounts for.
    unwanted: list[str]


def score_case(case: ReflectCase, kept: list[Flag], *, dropped: int) -> CaseResult:
    """Score the flags the step's guardrail kept for one case, and how many it dropped."""
    flags = kept_flags(case, kept)
    missing = find_missing(case, flags)
    unwanted = find_unwanted(case, flags)
    passed: dict[Check, bool] = {
        "found": missing == [],
        "precise": unwanted == [],
        "grounded": dropped == 0,
        "fixable": all(is_fixable_wording(flag) for flag in kept),
        "short": all(is_short(flag) for flag in kept),
    }
    return CaseResult(name=case.name, passed=passed, missing=missing, unwanted=unwanted)


def failed_case(case: ReflectCase) -> CaseResult:
    """A case the model couldn't answer: it fails every check."""
    return CaseResult(
        name=case.name,
        passed=dict.fromkeys(CHECKS, False),
        missing=[],
        unwanted=[],
    )


def kept_flags(case: ReflectCase, kept: list[Flag]) -> list[KeptFlag]:
    """Each kept flag with the place a missing one goes: its area if listed, else the research."""
    area_names = {requirement.area for requirement in case.requirements}
    flags: list[KeptFlag] = []

    for flag in kept:
        is_on_listed_area = flag.kind == "missing" and flag.area in area_names
        area = flag.area if is_on_listed_area else None
        kept_flag = KeptFlag(
            kind=flag.kind,
            requirements=flag.requirements,
            area=area,
            note=flag.note,
        )
        flags.append(kept_flag)

    return flags


def is_fixable_wording(flag: Flag) -> bool:
    """A wording flag must come with one rewrite, for one requirement. Other kinds pass."""
    is_wording = flag.kind == "not_what_the_page_says"
    if is_wording:
        return has_one_rewrite(flag)

    return True


def is_short(flag: Flag) -> bool:
    """Whether the flag's note is short enough to read at a glance."""
    return len(flag.note.split()) <= NOTE_MAX_WORDS


def find_missing(case: ReflectCase, flags: list[KeptFlag]) -> list[str]:
    """Each planted problem no kept flag of its kind names in full."""
    missing: list[str] = []

    for planted in case.expected:
        is_found = any(names_all(flag, planted) for flag in flags)
        if is_found:
            continue
        missing.append(describe(planted.kind, planted.requirements, planted.area))

    return missing


def find_unwanted(case: ReflectCase, flags: list[KeptFlag]) -> list[str]:
    """Each kept flag that shares no requirement with a planted problem of its kind."""
    unwanted: list[str] = []

    for flag in flags:
        is_planted = any(shares_one(flag, planted) for planted in case.expected)
        if is_planted:
            continue
        described = describe(flag.kind, flag.requirements, flag.area)
        unwanted.append(f'{described}: "{flag.note}"')

    return unwanted


def describe(kind: FlagKind, requirements: list[str], area: str | None) -> str:
    """A flag in one short line: its kind, then its requirements, or for missing, its place."""
    if kind == "missing":
        return f"missing: on {area or 'the whole research'}"

    return f"{kind}: {', '.join(requirements)}"


def names_all(flag: KeptFlag, planted: PlantedFlag) -> bool:
    """Whether the flag is of the planted kind and names every requirement it is about."""
    is_same_kind = flag.kind == planted.kind
    if planted.kind == "missing":
        return is_same_kind and flag.area == planted.area

    names_every_one = set(planted.requirements) <= set(flag.requirements)
    return is_same_kind and names_every_one


def shares_one(flag: KeptFlag, planted: PlantedFlag) -> bool:
    """Whether the flag is of the planted kind and names one of its requirements, or its place."""
    is_same_kind = flag.kind == planted.kind
    if planted.kind == "missing":
        return is_same_kind and flag.area == planted.area

    shares_a_requirement = set(planted.requirements) & set(flag.requirements) != set()
    return is_same_kind and shares_a_requirement


def share_passed(results: list[CaseResult], check: Check) -> float:
    """The share of cases that passed one check."""
    passed = [result.passed[check] for result in results]
    return sum(passed) / len(passed)


def passes(results: list[CaseResult]) -> bool:
    """Whether every check reaches its pass rate."""
    return all(share_passed(results, check) >= PASS_RATES[check] for check in CHECKS)
