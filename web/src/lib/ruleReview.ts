/**
 * The admin's last look at the drafted rules: pure changes to them while they edit, what a rule's
 * number must be, and the request that saves the edits. The engine applies the same rules again;
 * these only show a problem before anything is sent.
 */

import type { Rule, RuleSet } from "@/api/builder";
import type { UpdateRulesRequest } from "@/api/rules";
import type { ReviewFailure } from "@/lib/sourceReview";

/** Where the admin's review of the rules stands, and what they can do next. */
export type RuleReview = {
  ruleCount: number;
  /** When the admin approved the rules; null until they do. */
  approvedAt: string | null;
  isEditing: boolean;
  isSaving: boolean;
  isApproving: boolean;
  saveFailure: ReviewFailure | null;
  approveFailure: ReviewFailure | null;
  startEditing: () => void;
  cancelEditing: () => void;
  save: (request: UpdateRulesRequest) => void;
  approve: () => void;
};

/** One rule being edited, with its number as typed: empty for a check that takes none. */
export type RuleEdit = { rule: Rule; value: string };

/** Who uploads one document, as typed: empty when every customer does. */
export type DocumentEdit = { name: string; customers: string };

/** The rules and documents as the admin has them so far. */
export type RuleEdits = { rules: RuleEdit[]; documents: DocumentEdit[] };

/** One document a kept rule reads, with the rules on it. */
export type DocumentGroup = { document: DocumentEdit; rules: RuleEdit[] };

// A whole number, such as 90.
const WHOLE_NUMBER = /^\d+$/;

const MIN_DAYS = 1;
const MAX_PERCENT = 100;

/** The drafted rules, ready to edit. */
export function startEdits(ruleSet: RuleSet): RuleEdits {
  return {
    rules: ruleSet.rules.map((rule) => ({ rule, value: valueOf(rule) })),
    documents: ruleSet.documents.map((document) => ({
      name: document.name,
      customers: document.onlyFor ?? "",
    })),
  };
}

/** The edits without the rule the admin removed. */
export function withoutRule(edits: RuleEdits, ruleId: string): RuleEdits {
  return { ...edits, rules: edits.rules.filter((edit) => edit.rule.ruleId !== ruleId) };
}

/** The edits with one rule's number as the admin typed it. */
export function withValue(edits: RuleEdits, ruleId: string, value: string): RuleEdits {
  const rules = edits.rules.map((edit) =>
    edit.rule.ruleId === ruleId ? { ...edit, value } : edit,
  );
  return { ...edits, rules };
}

/** The edits with the customers the admin says upload one document. */
export function withCustomers(edits: RuleEdits, name: string, customers: string): RuleEdits {
  const documents = edits.documents.map((document) =>
    document.name === name ? { ...document, customers } : document,
  );
  return { ...edits, documents };
}

/** Each document a kept rule reads or compares with, with the rules on it. */
export function documentGroups(edits: RuleEdits): DocumentGroup[] {
  const readNames = edits.rules.flatMap(({ rule }) => [rule.document, rule.compareDocument]);
  const documents = edits.documents.filter((document) => readNames.includes(document.name));

  return documents.map((document) => ({
    document,
    rules: edits.rules.filter(({ rule }) => rule.document === document.name),
  }));
}

/** What a rule's number is, as its field's label; null for a check that takes none. */
export function valueLabel(rule: Rule): string | null {
  switch (rule.operator) {
    case "max_age":
      return "Days old, at most";
    case "within_tolerance":
      return "Percent apart, at most";
    default:
      return null;
  }
}

/** What is wrong with a rule's number as typed, or null when it can be saved. */
export function valueProblem({ rule, value }: RuleEdit): string | null {
  const typed = value.trim();
  const isDays = rule.operator === "max_age";
  const isPercent = rule.operator === "within_tolerance";
  const isWholeDays = WHOLE_NUMBER.test(typed) && Number(typed) >= MIN_DAYS;
  const isShare = Number(typed) > 0 && Number(typed) < MAX_PERCENT;

  if (isDays && !isWholeDays) {
    return "Enter a whole number of days, 1 or more.";
  }

  return isPercent && !isShare ? "Enter a percent between 0 and 100." : null;
}

/** The request that saves the edits: each kept rule's number, and who uploads each document. */
export function toRulesRequest(edits: RuleEdits): UpdateRulesRequest {
  return {
    rules: edits.rules.map(({ rule, value }) => ({
      ruleId: rule.ruleId,
      maxAgeDays: rule.operator === "max_age" ? Number(value) : null,
      tolerancePercent: rule.operator === "within_tolerance" ? Number(value) : null,
    })),
    documents: documentGroups(edits).map(({ document }) => {
      const customers = document.customers.trim();
      return { name: document.name, onlyFor: customers === "" ? null : customers };
    }),
  };
}

function valueOf(rule: Rule): string {
  const value = rule.maxAgeDays ?? rule.tolerancePercent;
  return value === null ? "" : String(value);
}
