/**
 * Plain words for the rules step 6 drafted: the check each one runs, what happens when it fails,
 * and the rules grouped by the document they read.
 */

import type { Rule } from "@/api/builder";
import { formatAreaName } from "@/lib/formatResearch";

// The word "id" in a name, such as "National id", which reads as "ID".
const ID_WORD = /\bid\b/gi;

/** The rules that read one document, in the order the engine listed them. */
export type DocumentRules = {
  document: string;
  rules: Rule[];
};

/** The check a rule runs, in a few words: "At most 90 days old", "Matches the passport". */
export function formatCheck(rule: Rule): string {
  const compared = formatNameInSentence(rule.compareDocument);

  switch (rule.operator) {
    case "required_document":
      return "Document required";
    case "not_expired":
      return "Not expired";
    case "max_age":
      return `At most ${String(rule.maxAgeDays ?? 0)} days old`;
    case "matches_across":
      return `Matches the ${compared}`;
    case "within_tolerance":
      return `Within ${String(rule.tolerancePercent ?? 0)}% of the ${compared}`;
    case "present":
      return `Has ${formatNameInSentence(rule.fact)}`;
  }
}

/** What a failed check asks of the customer or the admin. */
export function formatSeverity(severity: Rule["severity"]): string {
  if (severity === "fix") {
    return "If it fails, the customer is asked to fix it.";
  }

  return "If it fails, the case fails and the admin decides.";
}

/** A document's or fact's name as the admin reads it: "utility_bill" becomes "Utility bill". */
export function formatDocumentName(name: string): string {
  return formatAreaName(name).replace(ID_WORD, "ID");
}

/** A name for the middle of a sentence, "national ID"; an empty string when there is none. */
export function formatNameInSentence(name: string | null): string {
  if (name === null) {
    return "";
  }

  return formatAreaName(name).toLowerCase().replace(ID_WORD, "ID");
}

/** The rules grouped by the document they read, documents in first-seen order. */
export function rulesByDocument(rules: Rule[]): DocumentRules[] {
  const groups: DocumentRules[] = [];

  for (const rule of rules) {
    const group = groups.find((existing) => existing.document === rule.document);

    if (group === undefined) {
      groups.push({ document: rule.document, rules: [rule] });
    } else {
      group.rules.push(rule);
    }
  }

  return groups;
}
