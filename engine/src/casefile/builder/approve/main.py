"""The admin's last look at the drafted rules: apply their edits, by plain rules.

The admin removes a rule, changes its number, or says which customers upload a document. No AI
runs in this step: code applies the edits, and the admin decides.
Rules: an edit names a rule and a document the draft has, since writing a new rule comes later. A
rule keeps its own check and quote, whatever the browser sends, so the evidence can't be edited. A
removed rule's requirement goes to the ones checked by hand, so nothing the pages require
disappears. An edited rule must still fit its check. Approving needs at least one rule.
"""

from casefile.api.routes.builder.update_rules.models import (
    EditedDocument,
    EditedRule,
    UpdateRulesRequest,
)
from casefile.builder.draft_rules.main import documents_read
from casefile.builder.review.main import ensure_listed_once
from casefile.errors import InputError
from casefile.pipeline import Requirement, RuleSet, UncheckedRequirement
from casefile.rules.rule import DocumentType, Rule, problems_with

# Why a removed rule's requirement has no rule, for the admin to read.
REMOVED_REASON = "You removed its rule, so check it by hand."


def apply_rule_edits(rule_set: RuleSet, edits: UpdateRulesRequest) -> RuleSet:
    """The rule set as the admin edited it: the rules they kept, and what they left unchecked."""
    rules = edit_rules(rule_set.rules, edits.rules)
    edited_documents = edit_documents(rule_set.documents, edits.documents)
    # A document no kept rule reads isn't asked of the customer any more.
    documents = documents_read(edited_documents, rules)
    ensure_rules_fit(rules, documents)

    newly_unchecked = requirements_left_unchecked(rule_set.rules, rules)
    unchecked = [*rule_set.unchecked, *newly_unchecked]
    return RuleSet(documents=documents, rules=rules, unchecked=unchecked)


def ensure_ready_to_approve(rule_set: RuleSet) -> None:
    """Raise InputError while there is no rule: the pipeline would check nothing."""
    has_rules = rule_set.rules != []

    if has_rules:
        return

    message = "the pipeline has no rule, so it would check nothing: research it again first"
    raise InputError(message)


def edit_rules(drafted: list[Rule], edits: list[EditedRule]) -> list[Rule]:
    """The drafted rules the admin kept, in the order they were drafted, with their numbers."""
    edited_ids = [edit.rule_id for edit in edits]
    ensure_listed_once(edited_ids, "the rules")
    ensure_known(edited_ids, [rule.rule_id for rule in drafted], "rule")

    edits_by_id = {edit.rule_id: edit for edit in edits}
    return [
        with_edited_value(rule, edits_by_id[rule.rule_id])
        for rule in drafted
        if rule.rule_id in edits_by_id
    ]


def edit_documents(drafted: list[DocumentType], edits: list[EditedDocument]) -> list[DocumentType]:
    """The drafted documents, each with the customers the admin says upload it."""
    edited_names = [edit.name for edit in edits]
    ensure_listed_once(edited_names, "the documents")
    ensure_known(edited_names, [document.name for document in drafted], "document")

    customers = {document.name: document.only_for for document in drafted}
    for edit in edits:
        customers[edit.name] = edit.only_for

    return [
        document.model_copy(update={"only_for": customers[document.name]}) for document in drafted
    ]


def ensure_known(names: list[str], drafted_names: list[str], kind: str) -> None:
    """Raise InputError when the admin's edit names something the draft doesn't have."""
    unknown = [name for name in names if name not in drafted_names]

    if unknown:
        message = f"the draft has no {kind} called {', '.join(unknown)}"
        raise InputError(message)


def with_edited_value(rule: Rule, edit: EditedRule) -> Rule:
    """The rule with the admin's number, and words that say it; unchanged when the number is."""
    edited = rule.model_copy(
        update={
            "max_age_days": edit.max_age_days,
            "tolerance_percent": edit.tolerance_percent,
        }
    )
    if edited == rule:
        return rule

    # The drafted words can repeat the old number, such as "issued in the last 90 days".
    return edited.model_copy(update={"description": describe_value(edited)})


def describe_value(rule: Rule) -> str:
    """What a rule with a number checks, in the words its number gives it."""
    document = rule.document.replace("_", " ").capitalize()

    if rule.tolerance_percent is None:
        return f"{document} is at most {rule.max_age_days} days old"

    fact = (rule.fact or "").replace("_", " ")
    compared = (rule.compare_document or "").replace("_", " ")
    return f"{document} {fact} is within {rule.tolerance_percent:g}% of the {compared}"


def ensure_rules_fit(rules: list[Rule], documents: list[DocumentType]) -> None:
    """Raise InputError when an edited rule no longer fits its check, such as 0 days old."""
    problems: list[str] = []

    for rule in rules:
        for problem in problems_with(rule, documents):
            problems.append(f"{rule.rule_id}: {problem}")

    if problems:
        raise InputError("; ".join(problems))


def requirements_left_unchecked(
    drafted: list[Rule], kept: list[Rule]
) -> list[UncheckedRequirement]:
    """The requirement of each removed rule, once, unless a kept rule still checks it."""
    settled = [rule.source for rule in kept]
    unchecked: list[UncheckedRequirement] = []

    for rule in drafted:
        source = rule.source
        if source in settled:
            continue

        settled.append(source)
        requirement = Requirement(
            description=source.requirement,
            quote=source.quote,
            url=source.url,
        )
        left_unchecked = UncheckedRequirement(
            area=source.area,
            requirement=requirement,
            reason=REMOVED_REASON,
        )
        unchecked.append(left_unchecked)

    return unchecked
