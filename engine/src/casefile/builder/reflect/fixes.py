"""Step 5's fixes: mistakes in step 4's reading that Reflect named, applied by plain code.

The model only names a mistake. Code applies one fixed rule per kind, and keeps a record of each fix
with the requirements as they were, so the admin can see what changed:
- duplicate: the requirement listed first stays; the others go.
- not_a_customer_check and not_for_this_request: the requirements named go. Step 4 was told to
  leave such requirements out.
- not_what_the_page_says: the requirement's plain words become the model's rewrite, which says only
  what its quote says. Its quote and page stay. Without a rewrite, or naming more than one
  requirement, code can't fix it, so it stays a question for the admin.
"""

from pydantic import BaseModel

from casefile.builder.reflect.schema import Flag, FlagKind, NumberedRequirement
from casefile.pipeline import ReviewNote

# The kinds whose requirements go: step 4 should not have listed them.
REMOVED_KINDS: list[FlagKind] = ["not_a_customer_check", "not_for_this_request"]


class FixedReading(BaseModel):
    """The requirements left after the fixes, reworded where fixed, and a record of each fix."""

    numbered: list[NumberedRequirement]
    fixes: list[ReviewNote]


def is_fixable(flag: Flag) -> bool:
    """Whether code can fix the flag itself, rather than ask the admin."""
    if flag.kind == "not_what_the_page_says":
        return has_one_rewrite(flag)

    is_duplicate = flag.kind == "duplicate"
    is_removed_kind = flag.kind in REMOVED_KINDS
    return is_duplicate or is_removed_kind


def has_one_rewrite(flag: Flag) -> bool:
    """A rewrite fixes wording only when the flag gives one, for one requirement."""
    has_rewrite = bool(flag.fixed_description)
    names_one = len(flag.requirements) == 1
    return has_rewrite and names_one


def apply_fixes(numbered: list[NumberedRequirement], fixes: list[Flag]) -> FixedReading:
    """Remove and reword requirements as the fixes say, and record each fix."""
    removed = numbers_removed(numbered, fixes)
    rewrites = rewrites_of(fixes)
    kept: list[NumberedRequirement] = []

    for entry in numbered:
        is_removed = entry.number in removed
        if not is_removed:
            kept.append(reworded(entry, rewrites))

    by_number = {entry.number: entry for entry in numbered}
    records = [fix_record(flag, by_number) for flag in fixes]
    return FixedReading(numbered=kept, fixes=records)


def numbers_removed(numbered: list[NumberedRequirement], fixes: list[Flag]) -> set[str]:
    """The requirements the fixes remove: a duplicate's later ones, and all of a removed kind."""
    position = {entry.number: index for index, entry in enumerate(numbered)}
    removed: set[str] = set()

    for flag in fixes:
        if flag.kind == "duplicate":
            in_list_order = sorted(flag.requirements, key=lambda number: position[number])
            removed.update(in_list_order[1:])
        elif flag.kind in REMOVED_KINDS:
            removed.update(flag.requirements)

    return removed


def rewrites_of(fixes: list[Flag]) -> dict[str, str]:
    """Each reworded requirement's number, with its new plain words."""
    rewrites: dict[str, str] = {}

    for flag in fixes:
        if flag.kind == "not_what_the_page_says" and flag.fixed_description:
            rewrites[flag.requirements[0]] = flag.fixed_description

    return rewrites


def reworded(entry: NumberedRequirement, rewrites: dict[str, str]) -> NumberedRequirement:
    """The requirement with its new plain words, or as it was when nothing rewrote it."""
    new_description = rewrites.get(entry.number)

    if new_description is None:
        return entry

    requirement = entry.requirement.model_copy(update={"description": new_description})
    return entry.model_copy(update={"requirement": requirement})


def fix_record(flag: Flag, by_number: dict[str, NumberedRequirement]) -> ReviewNote:
    """What the admin sees of a fix: what was wrong, why, and the requirements before the fix."""
    requirements = [by_number[number].requirement for number in flag.requirements]
    return ReviewNote(
        kind=flag.kind,
        note=flag.note,
        detail=flag.detail,
        is_fixed=True,
        requirements=requirements,
    )
