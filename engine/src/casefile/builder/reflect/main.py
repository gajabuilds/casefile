"""Step 5, Reflect: review the requirements as a whole, fix step 4's own mistakes, and ask the rest.

A gap, an area with no requirement, is found by plain code. Every other kind of note needs reading,
so one model call reads every requirement at once, with the request and its areas. It reads only
the requirements, not their pages, so the call stays small. The kinds are explained in
casefile/pipeline.py.

Four kinds are step 4's own mistakes: a duplicate, a requirement that isn't a check on the customer
or isn't for this request, and plain words that say more than their quote. Code fixes them, as
fixes.py explains, and keeps a record of each fix for the admin. The rest need a person: something
missing, a conflict, an unclear or out-of-date requirement. Those are the admin's questions.

Guardrail, in plain code: a note must point at requirements that exist, by the number code gave
them: two or more for a conflict or a duplicate, one or more otherwise. A missing note points at no
requirement and goes on its area, or on the whole research when research picked no area for it. It
is dropped when its area has no requirement, as the gap already says so. Other flags are dropped and
counted. So a note always shows real, quoted requirements, never something from the model's memory.
One pass, no retry.
"""

from pathlib import Path

from pydantic import BaseModel

from casefile.ai import client
from casefile.ai.client import load_prompt
from casefile.builder.reflect.fixes import apply_fixes, is_fixable
from casefile.builder.reflect.schema import Flag, FlagKind, Flags, NumberedRequirement
from casefile.config import settings
from casefile.pipeline import Requirement, Research, ResearchArea, ReviewNote
from casefile.tracing import log

PROMPT = load_prompt("reflect", Path(__file__).parent / "prompt.md")

# A conflict is a disagreement, and a duplicate a repeat: each needs two requirements at least.
PAIRED_KINDS: list[FlagKind] = ["conflict", "duplicate"]
PAIRED_MIN_REQUIREMENTS = 2

GAP_NOTE = "No requirement found on this area's pages."
GAP_DETAIL = "Add a page that says what to check, or remove the area."


class PlacedNote(BaseModel):
    """A question for the admin, and the areas it goes on. None: it goes on the whole research."""

    areas: list[str]
    note: ReviewNote


async def reflect(research: Research) -> Research:
    """Return the research with step 4's mistakes fixed, the admin's questions, and each fix."""
    numbered = number_requirements(research)
    flags = await ask_for_flags(research, numbered)
    grounded = keep_grounded(flags, numbered, areas=research.areas)

    fixes = [flag for flag in grounded if is_fixable(flag)]
    questions = [flag for flag in grounded if not is_fixable(flag)]
    fixed = apply_fixes(numbered, fixes)
    fixed_research = with_requirements(research, fixed.numbered)
    placed = place_questions(questions, fixed.numbered, areas=fixed_research.areas)

    log.info(
        "builder.reflect_done",
        requirements=len(numbered),
        fixes=len(fixes),
        questions=len(placed),
        dropped=len(flags) - len(grounded),
    )
    return with_notes(fixed_research, placed, fixes=fixed.fixes)


def number_requirements(research: Research) -> list[NumberedRequirement]:
    """Every requirement of every area, numbered R1, R2 and on, in the order they are listed."""
    numbered: list[NumberedRequirement] = []

    for area in research.areas:
        for requirement in area.requirements:
            number = f"R{len(numbered) + 1}"
            entry = NumberedRequirement(number=number, area=area.area, requirement=requirement)
            numbered.append(entry)

    return numbered


async def ask_for_flags(research: Research, numbered: list[NumberedRequirement]) -> list[Flag]:
    """Ask the model what problems the requirements have. With none listed, ask nothing."""
    has_requirements = numbered != []
    if has_requirements:
        return await ask_model(research, numbered)

    return []


async def ask_model(research: Research, numbered: list[NumberedRequirement]) -> list[Flag]:
    """One call to the large model with the request, its areas and every numbered requirement."""
    intent = research.intent
    documents = ", ".join(intent.documents) or "none named"

    # The areas and requirements go between markers: their words come from web pages and from
    # research, so they are data.
    content = (
        f"Country: {intent.country}\nCustomer: {intent.customer}\nProduct: {intent.product}\n"
        f"What the admin wants: {intent.summary}\nDocuments the admin named: {documents}\n\n"
        f"<areas>\n{area_lines(research.areas)}\n</areas>\n\n"
        f"<requirements>\n{requirement_lines(numbered)}\n</requirements>"
    )

    answer = await client.model_client.ask(
        model=settings.model_large,
        prompt=PROMPT,
        content=content,
        output_type=Flags,
        effort="medium",
    )
    return answer.flags


def area_lines(areas: list[ResearchArea]) -> str:
    """Each area as the model reads it: its name, why the request needs it, how many it holds."""
    lines: list[str] = []

    for area in areas:
        count = len(area.requirements)
        listed = f"{count} requirements" if count > 0 else "no requirements, already noted"
        lines.append(f"{area.area}: {area.reason} ({listed})")

    return "\n".join(lines)


def requirement_lines(numbered: list[NumberedRequirement]) -> str:
    """Each requirement as the model reads it: its number, area and words, its quote and page."""
    lines: list[str] = []

    for entry in numbered:
        requirement = entry.requirement
        lines.append(f"{entry.number} [{entry.area}] {requirement.description}")
        lines.append(f'   Quote: "{requirement.quote}"')
        lines.append(f"   Page: {requirement.url}")

    return "\n".join(lines)


def keep_grounded(
    flags: list[Flag],
    numbered: list[NumberedRequirement],
    *,
    areas: list[ResearchArea],
) -> list[Flag]:
    """Keep each flag that points at real requirements, or a missing one about a listed area.

    A kept flag names each of its requirements once, in the model's order.
    """
    by_number = {entry.number: entry for entry in numbered}
    areas_by_name = {area.area: area for area in areas}
    kept: list[Flag] = []

    for flag in flags:
        unique = flag.model_copy(update={"requirements": unique_numbers(flag)})
        if flag.kind == "missing":
            is_kept = is_grounded_missing(unique, areas_by_name)
        else:
            is_kept = is_grounded(unique, by_number)

        if is_kept:
            kept.append(unique)

    return kept


def unique_numbers(flag: Flag) -> list[str]:
    """Each number once, in the model's order: a number named twice is still one requirement."""
    return list(dict.fromkeys(flag.requirements))


def is_grounded_missing(flag: Flag, areas_by_name: dict[str, ResearchArea]) -> bool:
    """A missing note names no requirement, and isn't about an area the gap note already covers."""
    names_none = flag.requirements == []
    area = areas_by_name.get(flag.area or "")
    is_on_a_gap = area is not None and area.requirements == []
    return names_none and not is_on_a_gap


def is_grounded(flag: Flag, by_number: dict[str, NumberedRequirement]) -> bool:
    """Every number the flag names exists, and it names enough of them for its kind."""
    is_known = all(number in by_number for number in flag.requirements)
    is_enough = len(flag.requirements) >= needed_count(flag)
    return is_known and is_enough


def needed_count(flag: Flag) -> int:
    """How many requirements a flag must name: two for a conflict or a duplicate, one otherwise."""
    if flag.kind in PAIRED_KINDS:
        return PAIRED_MIN_REQUIREMENTS

    return 1


def with_requirements(research: Research, numbered: list[NumberedRequirement]) -> Research:
    """The research with each area's requirements as the fixes left them."""
    areas: list[ResearchArea] = []

    for area in research.areas:
        requirements = [entry.requirement for entry in numbered if entry.area == area.area]
        areas.append(area.model_copy(update={"requirements": requirements}))

    return research.model_copy(update={"areas": areas})


def place_questions(
    questions: list[Flag],
    numbered: list[NumberedRequirement],
    *,
    areas: list[ResearchArea],
) -> list[PlacedNote]:
    """Each question as a note on one area, or the whole research, about the requirements left.

    A question about a requirement a fix removed loses it; one left naming too few is dropped.
    """
    by_number = {entry.number: entry for entry in numbered}
    area_names = {area.area for area in areas}
    placed: list[PlacedNote] = []

    for flag in questions:
        if flag.kind == "missing":
            areas_for_missing = missing_areas(flag, area_names)
            placed.append(PlacedNote(areas=areas_for_missing, note=note_of(flag, [])))
            continue

        entries = [by_number[number] for number in flag.requirements if number in by_number]
        is_enough = len(entries) >= needed_count(flag)
        if is_enough:
            requirements = [entry.requirement for entry in entries]
            # On the area of its first requirement only, so a note about two areas shows once.
            first_area = entries[0].area
            placed.append(PlacedNote(areas=[first_area], note=note_of(flag, requirements)))

    return placed


def missing_areas(flag: Flag, area_names: set[str]) -> list[str]:
    """A missing note goes on its area when research picked it. Otherwise, on the whole research."""
    area_name = flag.area or ""
    is_listed = area_name in area_names

    if is_listed:
        return [area_name]

    return []


def note_of(flag: Flag, requirements: list[Requirement]) -> ReviewNote:
    """A question as the admin reads it: a short line, the detail behind it, its requirements."""
    return ReviewNote(kind=flag.kind, note=flag.note, detail=flag.detail, requirements=requirements)


def with_notes(
    research: Research, placed: list[PlacedNote], *, fixes: list[ReviewNote]
) -> Research:
    """The research with each area's questions, and its own questions and fixes.

    Replaces any notes from an earlier check.
    """
    areas: list[ResearchArea] = []
    for area in research.areas:
        areas.append(area.model_copy(update={"notes": notes_for(area, placed)}))

    research_questions = [entry.note for entry in placed if entry.areas == []]
    research_notes = research_questions + fixes
    return research.model_copy(update={"areas": areas, "notes": research_notes})


def notes_for(area: ResearchArea, placed: list[PlacedNote]) -> list[ReviewNote]:
    """An area's notes: a gap first when it has no requirement, then each question about it."""
    notes: list[ReviewNote] = []

    is_gap = area.requirements == []
    if is_gap:
        notes.append(ReviewNote(kind="gap", note=GAP_NOTE, detail=GAP_DETAIL, requirements=[]))

    for entry in placed:
        if area.area in entry.areas:
            notes.append(entry.note)

    return notes
