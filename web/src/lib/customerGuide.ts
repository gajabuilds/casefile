/**
 * What the customer is told to upload, written from the drafted documents and rules, so the guide
 * and the checks can't disagree. It asks only for what the customer can put right: a check the
 * admin settles, such as a name that differs between two documents, isn't in it.
 */

import type { Rule, RuleSet } from "@/api/builder";
import { formatDocumentName, formatNameInSentence } from "@/lib/formatRules";

type DocumentType = RuleSet["documents"][number];

/** One document to upload: what it is, and what it must be or show to pass its checks. */
export type GuideDocument = {
  /** The pipeline's own name for it, such as "iqama", which an upload names. */
  type: string;
  name: string;
  description: string;
  asks: string[];
};

/** The documents the same customers upload, such as "Saudi citizens" or "Every customer". */
export type GuideGroup = {
  customers: string;
  documents: GuideDocument[];
};

const EVERY_CUSTOMER = "Every customer";

/** The documents grouped by who uploads them: every customer's first, then each kind's. */
export function customerGuide(ruleSet: RuleSet): GuideGroup[] {
  const forEveryone: GuideGroup = { customers: EVERY_CUSTOMER, documents: [] };
  const forSome: GuideGroup[] = [];

  for (const document of ruleSet.documents) {
    const customers = document.onlyFor ?? null;
    const group = customers === null ? forEveryone : groupFor(forSome, customers);
    group.documents.push(guideFor(document, ruleSet.rules));
  }

  const groups = [forEveryone, ...forSome];
  return groups.filter((group) => group.documents.length > 0);
}

/** The kinds of customer the documents name, such as "Foreign residents", each once. */
export function customerGroups(ruleSet: RuleSet): string[] {
  const named = ruleSet.documents.flatMap((document) => document.onlyFor ?? []);
  return [...new Set(named)];
}

/** What one customer uploads: every customer's documents first, then those of their groups. */
export function documentsFor(ruleSet: RuleSet, groups: string[]): GuideDocument[] {
  const documents = ruleSet.documents.filter((document) => {
    const onlyFor = document.onlyFor ?? null;
    return onlyFor === null || groups.includes(onlyFor);
  });
  const names = documents.map((document) => document.name);

  // A check against a document this customer doesn't upload can't be asked of them.
  const rules = ruleSet.rules.filter((rule) => {
    const compared = rule.compareDocument ?? null;
    return compared === null || names.includes(compared);
  });

  const guide = customerGuide({ ...ruleSet, documents, rules });
  return guide.flatMap((group) => group.documents);
}

/** The group for these customers, added when the document is their first. */
function groupFor(groups: GuideGroup[], customers: string): GuideGroup {
  const existing = groups.find((group) => group.customers === customers);

  if (existing !== undefined) {
    return existing;
  }

  const added: GuideGroup = { customers, documents: [] };
  groups.push(added);
  return added;
}

function guideFor(document: DocumentType, rules: Rule[]): GuideDocument {
  const fixable = rules.filter((rule) => {
    return rule.document === document.name && rule.severity === "fix";
  });

  return {
    type: document.name,
    name: formatDocumentName(document.name),
    description: document.description,
    asks: [...fixable.flatMap(askOf), ...shownFacts(fixable)],
  };
}

/** What one check asks of the document. A required document asks nothing more than itself. */
function askOf(rule: Rule): string[] {
  const fact = formatDocumentName(rule.fact ?? "");
  const compared = formatNameInSentence(rule.compareDocument);

  switch (rule.operator) {
    case "not_expired":
      return ["Must not be expired"];
    case "max_age":
      return [`Must be at most ${String(rule.maxAgeDays ?? 0)} days old`];
    case "matches_across":
      return [`${fact} must match your ${compared}`];
    case "within_tolerance":
      return [`${fact} must be within ${String(rule.tolerancePercent ?? 0)}% of your ${compared}`];
    // The facts a document must show are asked for together, in one line.
    case "present":
    case "required_document":
      return [];
  }
}

/** The facts the document must show, in one line: "Must show: full name, address". */
function shownFacts(rules: Rule[]): string[] {
  const present = rules.filter((rule) => rule.operator === "present");
  // Two rules can need the same fact, such as an address: the customer reads it once.
  const names = [...new Set(present.map((rule) => formatNameInSentence(rule.fact)))];

  return names.length === 0 ? [] : [`Must show: ${names.join(", ")}`];
}
