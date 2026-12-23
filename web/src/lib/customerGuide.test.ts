import { describe, expect, it } from "vitest";

import type { Rule, RuleSet } from "@/api/builder";
import { customerGroups, customerGuide, documentsFor } from "@/lib/customerGuide";
import { GROUPED_RULE_SET } from "@/test/caseHandlers";
import { SPECIMEN_RULE, SPECIMEN_RULE_SET } from "@/test/handlers";

/** SPECIMEN_RULE, on the bank statement, with these fields changed. */
function ruleWith(changes: Partial<Rule>): Rule {
  return { ...SPECIMEN_RULE, ...changes };
}

/** A document the customer uploads: for every customer, unless onlyFor names some. */
function documentNamed(name: string, onlyFor: string | null = null): RuleSet["documents"][number] {
  return { name, description: `Your ${name}.`, onlyFor, facts: [] };
}

/** What the guide asks of the bank statement, for these rules. */
function asksFor(rules: Rule[]): string[] | undefined {
  return customerGuide({ ...SPECIMEN_RULE_SET, rules })[0]?.documents[0]?.asks;
}

describe("customerGuide", () => {
  it("names each document in words, with what it must be", () => {
    expect(customerGuide(SPECIMEN_RULE_SET)).toEqual([
      {
        customers: "Every customer",
        documents: [
          {
            type: "bank_statement",
            name: "Bank statement",
            description: "Your latest bank statement.",
            asks: ["Must be at most 90 days old"],
          },
        ],
      },
    ]);
  });

  it("puts every customer's documents first, then each kind of customer's own", () => {
    const documents = [
      documentNamed("national_id", "Saudi citizens"),
      documentNamed("iqama", "Foreign residents"),
      documentNamed("agreement"),
      documentNamed("iqama_statement", "Foreign residents"),
    ];

    const groups = customerGuide({ ...SPECIMEN_RULE_SET, documents, rules: [] });

    const names = groups.map((group) => [
      group.customers,
      group.documents.map((document) => document.name),
    ]);
    expect(names).toEqual([
      ["Every customer", ["Agreement"]],
      ["Saudi citizens", ["National ID"]],
      ["Foreign residents", ["Iqama", "Iqama statement"]],
    ]);
  });

  it("asks for every fact a document must show in one line, after the other asks", () => {
    const asks = asksFor([
      ruleWith({ operator: "present", fact: "full_name" }),
      ruleWith({ operator: "not_expired", fact: "expiry_date" }),
      ruleWith({ operator: "present", fact: "address" }),
    ]);

    expect(asks).toEqual(["Must not be expired", "Must show: full name, address"]);
  });

  it("asks for a fact once when two rules need it shown", () => {
    const asks = asksFor([
      ruleWith({ operator: "present", fact: "address", ruleId: "address_shown" }),
      ruleWith({ operator: "present", fact: "address", ruleId: "address_on_file" }),
    ]);

    expect(asks).toEqual(["Must show: address"]);
  });

  it("asks a document to agree with another when the customer can fix it", () => {
    const compared = { fact: "full_name", compareDocument: "passport", severity: "fix" } as const;

    const asks = asksFor([
      ruleWith({ ...compared, operator: "matches_across" }),
      ruleWith({ ...compared, operator: "within_tolerance", fact: "salary", tolerancePercent: 10 }),
    ]);

    expect(asks).toEqual([
      "Full name must match your passport",
      "Salary must be within 10% of your passport",
    ]);
  });

  it("leaves out a check the admin settles, and says nothing more of a required document", () => {
    const asks = asksFor([
      ruleWith({ operator: "matches_across", compareDocument: "passport", severity: "fail" }),
      ruleWith({ operator: "required_document", fact: null }),
    ]);

    expect(asks).toEqual([]);
  });

  it("has no group when no document is asked for", () => {
    expect(customerGuide({ ...SPECIMEN_RULE_SET, documents: [], rules: [] })).toEqual([]);
  });
});

describe("customerGroups", () => {
  it("names each kind of customer once", () => {
    const documents = [
      documentNamed("agreement"),
      documentNamed("iqama", "Foreign residents"),
      documentNamed("iqama_statement", "Foreign residents"),
      documentNamed("national_id", "Saudi citizens"),
    ];

    const groups = customerGroups({ ...SPECIMEN_RULE_SET, documents });

    expect(groups).toEqual(["Foreign residents", "Saudi citizens"]);
  });

  it("names none when every document is for every customer", () => {
    expect(customerGroups(SPECIMEN_RULE_SET)).toEqual([]);
  });
});

describe("documentsFor", () => {
  /** The names of what these customers upload. */
  function namesFor(groups: string[]): string[] {
    return documentsFor(GROUPED_RULE_SET, groups).map((document) => document.name);
  }

  it("asks for every customer's documents, then those of the customer's own groups", () => {
    expect(namesFor(["Foreign residents"])).toEqual(["Bank statement", "Iqama"]);
    expect(namesFor(["Foreign residents", "Saudi citizens"])).toEqual([
      "Bank statement",
      "National ID",
      "Iqama",
    ]);
  });

  it("asks for only every customer's documents when no group fits", () => {
    expect(namesFor([])).toEqual(["Bank statement"]);
  });

  it("doesn't ask a document to match one this customer doesn't upload", () => {
    const [forResident] = documentsFor(GROUPED_RULE_SET, ["Foreign residents"]);
    const [forCitizen] = documentsFor(GROUPED_RULE_SET, ["Saudi citizens"]);

    expect(forResident?.asks).toEqual(["Must be at most 90 days old"]);
    expect(forCitizen?.asks).toContain("Full name must match your national ID");
  });
});
