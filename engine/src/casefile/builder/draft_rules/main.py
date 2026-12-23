"""Step 6, Draft config: draft a rule for each requirement a check can test on a document.

One model call reads every requirement, numbered as step 5 numbers them, with the request. It lists
the documents to collect, with who uploads each and the facts the checks read on it, and drafts
each rule from one of the checks in casefile/rules/registry.py. A requirement no check can test,
such as screening a sanctions list, is skipped with a reason, so the admin knows to check it by
hand.

Guardrails, in plain code:
- A rule fits its check: it names a listed requirement, has its own snake_case id, and reads a
  listed document and a fact of the kind its check needs, with the value its check takes and no
  other, as casefile/rules/rule.py checks. The model is asked again, told each rule's problems, up
  to draft_retries times. A rule still wrong is left out.
- Code, not the model, copies each rule's source: its requirement's words, quote and page. So every
  rule quotes a requirement step 4 found on a saved page.
- Each requirement left with no rule is listed as unchecked, with the model's reason, or code's.
- Two requirements that need the same check get one rule, the first, which counts for both.
- Only the documents a kept rule reads are kept.
"""

import re
from pathlib import Path

from pydantic import BaseModel

from casefile.ai import client
from casefile.ai.client import load_prompt
from casefile.builder.draft_rules.schema import Draft, DraftedRule, SkippedRequirement
from casefile.builder.reflect.main import number_requirements, requirement_lines
from casefile.builder.reflect.schema import NumberedRequirement
from casefile.config import settings
from casefile.pipeline import Research, RuleSet, UncheckedRequirement
from casefile.rules.rule import (
    DocumentType,
    Rule,
    RuleSource,
    problems_with,
    without_repeats,
)
from casefile.tracing import log

PROMPT = load_prompt("draft_rules", Path(__file__).parent / "prompt.md")

# A rule's id: lowercase words joined by underscores, such as utility_bill_recent. A finding names
# the rule that made it by this id, so it must be plain and unique.
RULE_ID_PATTERN = re.compile(r"[a-z][a-z0-9]*(_[a-z0-9]+)*")

# Why a requirement has no rule when the model gave no reason: its rule didn't fit, even on a retry.
NO_RULE_REASON = "Casefile couldn't draft a check that fits it."


class KeptRule(BaseModel):
    """A rule code kept, and the number of the requirement it checks."""

    number: str
    rule: Rule


class RejectedRule(BaseModel):
    """A drafted rule that doesn't fit its check, and why, in words the model can fix."""

    rule_id: str
    requirement: str
    problems: list[str]


class CheckedRules(BaseModel):
    """A draft's rules, sorted: the ones that fit their check, and the ones that don't."""

    kept: list[KeptRule]
    rejected: list[RejectedRule]


async def draft_rules(research: Research) -> RuleSet:
    """Return the documents to collect, a rule for each check, and the requirements with none.

    Raises AIError when the model fails, and then no rule is kept.
    """
    numbered = number_requirements(research)
    draft = await ask_until_rules_fit(research, numbered)
    checked = check_rules(draft, numbered)

    rules = without_repeats([kept.rule for kept in checked.kept])
    documents = documents_read(draft.documents, rules)
    unchecked = unchecked_requirements(numbered, checked, skipped=draft.skipped)

    log.info(
        "builder.draft_done",
        requirements=len(numbered),
        rules=len(rules),
        rejected=len(checked.rejected),
        unchecked=len(unchecked),
    )
    return RuleSet(documents=documents, rules=rules, unchecked=unchecked)


async def ask_until_rules_fit(research: Research, numbered: list[NumberedRequirement]) -> Draft:
    """Ask for the draft, and again while a rule doesn't fit its check.

    Asks at most 1 + draft_retries times, and returns the last answer. With no requirement listed,
    there is nothing to check, so it asks nothing.
    """
    is_empty = numbered == []
    if is_empty:
        return Draft(documents=[], rules=[], skipped=[])

    draft = await ask_for_draft(research, numbered, rejected=[])

    for _ in range(settings.draft_retries):
        rejected = check_rules(draft, numbered).rejected
        is_all_fitting = rejected == []
        if is_all_fitting:
            return draft

        log.warning("builder.rules_rejected", rules=len(rejected))
        draft = await ask_for_draft(research, numbered, rejected=rejected)

    return draft


async def ask_for_draft(
    research: Research, numbered: list[NumberedRequirement], *, rejected: list[RejectedRule]
) -> Draft:
    """One call to the mid model with the request and every numbered requirement.

    On a retry, tell it which of its last rules don't fit their check, and why.
    """
    intent = research.intent
    documents = ", ".join(intent.documents) or "none named"

    # The requirements go between markers: their words come from web pages, so they are data.
    content = (
        f"Country: {intent.country}\nCustomer: {intent.customer}\nProduct: {intent.product}\n"
        f"What the admin wants: {intent.summary}\nDocuments the admin named: {documents}\n\n"
        f"<requirements>\n{requirement_lines(numbered)}\n</requirements>"
    )

    if rejected:
        content = (
            f"{content}\n\nIn your last answer, these rules don't fit their check:\n"
            f"{rejected_lines(rejected)}\nDraft every rule again, with these fixed."
        )

    return await client.model_client.ask(
        model=settings.model_mid,
        prompt=PROMPT,
        content=content,
        output_type=Draft,
        effort="medium",
    )


def rejected_lines(rejected: list[RejectedRule]) -> str:
    """Each rejected rule as the model reads it: its id, its requirement, and its problems."""
    lines: list[str] = []

    for rule in rejected:
        problems = "; ".join(rule.problems)
        lines.append(f"- {rule.rule_id} ({rule.requirement}): {problems}")

    return "\n".join(lines)


def check_rules(draft: Draft, numbered: list[NumberedRequirement]) -> CheckedRules:
    """Keep each rule that fits its check, with its source copied in, and reject the others."""
    requirements = {entry.number: entry for entry in numbered}
    kept: list[KeptRule] = []
    rejected: list[RejectedRule] = []

    for drafted in draft.rules:
        taken_ids = {kept_rule.rule.rule_id for kept_rule in kept}
        problems = rule_problems(
            drafted,
            requirements,
            taken_ids=taken_ids,
            documents=draft.documents,
        )

        if problems:
            rejected.append(
                RejectedRule(
                    rule_id=drafted.rule_id,
                    requirement=drafted.requirement,
                    problems=problems,
                )
            )
        else:
            entry = requirements[drafted.requirement]
            kept.append(KeptRule(number=entry.number, rule=rule_from(drafted, entry)))

    return CheckedRules(kept=kept, rejected=rejected)


def rule_problems(
    drafted: DraftedRule,
    requirements: dict[str, NumberedRequirement],
    *,
    taken_ids: set[str],
    documents: list[DocumentType],
) -> list[str]:
    """A rule names a listed requirement, has its own id, and fits the documents it reads."""
    entry = requirements.get(drafted.requirement)
    if entry is None:
        return [f"{drafted.requirement} is not a listed requirement"]

    is_snake_case = RULE_ID_PATTERN.fullmatch(drafted.rule_id) is not None
    if not is_snake_case:
        return [f"rule_id {drafted.rule_id} is not snake_case"]

    is_taken = drafted.rule_id in taken_ids
    if is_taken:
        return [f"rule_id {drafted.rule_id} is already another rule's"]

    return problems_with(rule_from(drafted, entry), documents)


def rule_from(drafted: DraftedRule, entry: NumberedRequirement) -> Rule:
    """The rule as saved: the model's check, and its requirement's own words as its source."""
    requirement = entry.requirement
    source = RuleSource(
        area=entry.area,
        requirement=requirement.description,
        quote=requirement.quote,
        url=requirement.url,
    )

    return Rule(
        rule_id=drafted.rule_id,
        description=drafted.description,
        operator=drafted.operator,
        document=drafted.document,
        fact=drafted.fact,
        compare_document=drafted.compare_document,
        compare_fact=drafted.compare_fact,
        max_age_days=drafted.max_age_days,
        tolerance_percent=drafted.tolerance_percent,
        severity=drafted.severity,
        source=source,
    )


def documents_read(documents: list[DocumentType], rules: list[Rule]) -> list[DocumentType]:
    """Each listed document a kept rule reads, once, in the order the model listed them."""
    read_names = names_read(rules)
    kept: list[DocumentType] = []

    for document in documents:
        is_read = document.name in read_names
        is_kept = document.name in {kept_document.name for kept_document in kept}
        if is_read and not is_kept:
            kept.append(document)

    return kept


def names_read(rules: list[Rule]) -> set[str]:
    """The names of the documents the rules read, compared ones included."""
    names: set[str] = set()

    for rule in rules:
        names.add(rule.document)
        if rule.compare_document is not None:
            names.add(rule.compare_document)

    return names


def unchecked_requirements(
    numbered: list[NumberedRequirement],
    checked: CheckedRules,
    *,
    skipped: list[SkippedRequirement],
) -> list[UncheckedRequirement]:
    """Each requirement no kept rule checks, with the model's reason, or code's if it gave none."""
    checked_numbers = {kept.number for kept in checked.kept}
    reasons = {skip.requirement: skip.reason for skip in skipped}
    unchecked: list[UncheckedRequirement] = []

    for entry in numbered:
        is_checked = entry.number in checked_numbers
        if is_checked:
            continue

        reason = reasons.get(entry.number, NO_RULE_REASON)
        unchecked_requirement = UncheckedRequirement(
            area=entry.area,
            requirement=entry.requirement,
            reason=reason,
        )
        unchecked.append(unchecked_requirement)

    return unchecked
