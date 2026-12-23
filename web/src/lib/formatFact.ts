/** Plain words for the facts read from a document: each value, and the evidence for it. */

import type { CaseFact } from "@/api/checker";
import { formatDate } from "@/lib/formatPipeline";

/** A fact's value as a person reads it: "30 Nov 2027" for a date, in British English. */
export function formatFactValue(fact: CaseFact, locale?: string): string {
  if (fact.value === null) {
    return "Not found on this document";
  }

  switch (fact.kind) {
    // A plain date has no time, so it is read in UTC: another time zone could show the day before.
    case "date":
      return formatDate(fact.value, locale, "UTC");
    case "number":
      return Number(fact.value).toLocaleString(locale);
    case "text":
      return fact.value;
  }
}

/**
 * Where a fact was read: 'Page 1 · "Expiry date 30 November 2027"'. A photo has no text to check
 * the words against, so its facts say so. Null when the fact wasn't found.
 */
export function formatEvidence(fact: CaseFact): string | null {
  if (fact.page === null || fact.value === null || fact.quote === null) {
    return null;
  }

  const parts = [`Page ${String(fact.page)}`];

  if (fact.status === "unverified") {
    parts.push("not double-checked");
  }

  // Text is shown in the document's own words already: its quote would only repeat them.
  const isValueQuoted = fact.quote.includes(fact.value);

  if (!isValueQuoted) {
    parts.push(`“${fact.quote}”`);
  }

  return parts.join(" · ");
}
