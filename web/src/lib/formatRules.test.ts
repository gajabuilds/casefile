import { describe, expect, it } from "vitest";

import type { Rule } from "@/api/builder";
import {
  formatCheck,
  formatDocumentName,
  formatNameInSentence,
  formatSeverity,
  rulesByDocument,
} from "@/lib/formatRules";
import { SPECIMEN_RULE } from "@/test/handlers";

/** SPECIMEN_RULE, with these fields changed. */
function ruleWith(changes: Partial<Rule>): Rule {
  return { ...SPECIMEN_RULE, ...changes };
}

describe("formatCheck", () => {
  it("names each check a rule can run in a few words", () => {
    expect(formatCheck(ruleWith({ operator: "required_document" }))).toBe("Document required");
    expect(formatCheck(ruleWith({ operator: "not_expired" }))).toBe("Not expired");
    expect(formatCheck(ruleWith({ operator: "present", fact: "full_name" }))).toBe("Has full name");
  });

  it("gives the age limit in days", () => {
    expect(formatCheck(ruleWith({ operator: "max_age", maxAgeDays: 90 }))).toBe(
      "At most 90 days old",
    );
  });

  it("names the document a comparison reads, with the tolerance where there is one", () => {
    const matching = ruleWith({ operator: "matches_across", compareDocument: "passport" });
    const tolerant = ruleWith({
      operator: "within_tolerance",
      compareDocument: "bank_statement",
      tolerancePercent: 10,
    });

    expect(formatCheck(matching)).toBe("Matches the passport");
    expect(formatCheck(tolerant)).toBe("Within 10% of the bank statement");
  });
});

describe("formatSeverity", () => {
  it("says who acts when a check fails", () => {
    expect(formatSeverity("fix")).toMatch(/customer is asked to fix it/);
    expect(formatSeverity("fail")).toMatch(/the case fails/);
  });
});

describe("formatDocumentName", () => {
  it("reads a document's name as words", () => {
    expect(formatDocumentName("utility_bill")).toBe("Utility bill");
  });

  it("writes ID in capitals, and leaves words that only contain it alone", () => {
    expect(formatDocumentName("national_id")).toBe("National ID");
    expect(formatDocumentName("residence_permit")).toBe("Residence permit");
  });
});

describe("formatNameInSentence", () => {
  it("reads a name in lower case, keeping ID in capitals", () => {
    expect(formatNameInSentence("national_id")).toBe("national ID");
  });

  it("is empty when there is no name", () => {
    expect(formatNameInSentence(null)).toBe("");
  });
});

describe("rulesByDocument", () => {
  it("groups the rules by the document they read, keeping the order they came in", () => {
    const passport = ruleWith({ ruleId: "passport_valid", document: "passport" });
    const second = ruleWith({ ruleId: "statement_named" });

    const groups = rulesByDocument([SPECIMEN_RULE, passport, second]);

    expect(groups).toEqual([
      { document: "bank_statement", rules: [SPECIMEN_RULE, second] },
      { document: "passport", rules: [passport] },
    ]);
  });

  it("has no group when there is no rule", () => {
    expect(rulesByDocument([])).toEqual([]);
  });
});
