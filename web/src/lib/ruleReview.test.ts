import { describe, expect, it } from "vitest";

import type { Rule, RuleSet } from "@/api/builder";
import {
  documentGroups,
  startEdits,
  toRulesRequest,
  valueLabel,
  valueProblem,
  withCustomers,
  withoutRule,
  withValue,
} from "@/lib/ruleReview";
import { SPECIMEN_RULE, SPECIMEN_RULE_SET } from "@/test/handlers";

// The payslip's salary is within 5% of the bank statement's: it reads two documents.
const SALARY_RULE: Rule = {
  ...SPECIMEN_RULE,
  ruleId: "salary_matches",
  operator: "within_tolerance",
  document: "payslip",
  fact: "monthly_salary",
  compareDocument: "bank_statement",
  compareFact: "salary_credit",
  maxAgeDays: null,
  tolerancePercent: 5,
};

const RULE_SET: RuleSet = {
  ...SPECIMEN_RULE_SET,
  documents: [
    ...SPECIMEN_RULE_SET.documents,
    { name: "payslip", description: "Your payslip.", onlyFor: "Employees", facts: [] },
  ],
  rules: [SPECIMEN_RULE, SALARY_RULE],
};

/** The names of the documents still asked for, in order. */
function documentNames(edits: ReturnType<typeof startEdits>): string[] {
  return documentGroups(edits).map((group) => group.document.name);
}

describe("documentGroups", () => {
  it("groups the rules by their document, with who uploads each", () => {
    const groups = documentGroups(startEdits(RULE_SET));

    expect(groups.map((group) => group.document)).toEqual([
      { name: "bank_statement", customers: "" },
      { name: "payslip", customers: "Employees" },
    ]);
    expect(groups.map((group) => group.rules.map(({ rule }) => rule.ruleId))).toEqual([
      ["bank_statement_recent"],
      ["salary_matches"],
    ]);
  });

  it("drops a document once no rule reads it, but keeps one a rule compares with", () => {
    const edits = startEdits(RULE_SET);

    expect(documentNames(withoutRule(edits, "salary_matches"))).toEqual(["bank_statement"]);
    expect(documentNames(withoutRule(edits, "bank_statement_recent"))).toEqual([
      "bank_statement",
      "payslip",
    ]);
  });
});

describe("valueLabel", () => {
  it("names the number of a check that takes one", () => {
    expect(valueLabel(SPECIMEN_RULE)).toBe("Days old, at most");
    expect(valueLabel(SALARY_RULE)).toBe("Percent apart, at most");
    expect(valueLabel({ ...SPECIMEN_RULE, operator: "present" })).toBeNull();
  });
});

describe("valueProblem", () => {
  it.each(["1", "90", " 60 "])("accepts %j days", (value) => {
    expect(valueProblem({ rule: SPECIMEN_RULE, value })).toBeNull();
  });

  it.each(["", "0", "-5", "7.5", "ninety"])("asks for whole days instead of %j", (value) => {
    expect(valueProblem({ rule: SPECIMEN_RULE, value })).toBe(
      "Enter a whole number of days, 1 or more.",
    );
  });

  it.each(["0.5", "5", "99"])("accepts %j percent", (value) => {
    expect(valueProblem({ rule: SALARY_RULE, value })).toBeNull();
  });

  it.each(["", "0", "100", "five"])("asks for a percent between 0 and 100, not %j", (value) => {
    expect(valueProblem({ rule: SALARY_RULE, value })).toBe("Enter a percent between 0 and 100.");
  });

  it("finds nothing wrong with a check that takes no number", () => {
    const rule: Rule = { ...SPECIMEN_RULE, operator: "present", maxAgeDays: null };

    expect(valueProblem({ rule, value: "" })).toBeNull();
  });
});

describe("toRulesRequest", () => {
  it("sends each kept rule's id and number, and who uploads each document", () => {
    const edits = withValue(startEdits(RULE_SET), "bank_statement_recent", " 60 ");

    expect(toRulesRequest(withCustomers(edits, "bank_statement", " Residents "))).toEqual({
      rules: [
        { ruleId: "bank_statement_recent", maxAgeDays: 60, tolerancePercent: null },
        { ruleId: "salary_matches", maxAgeDays: null, tolerancePercent: 5 },
      ],
      documents: [
        { name: "bank_statement", onlyFor: "Residents" },
        { name: "payslip", onlyFor: "Employees" },
      ],
    });
  });

  it("sends null for a document every customer uploads", () => {
    const edits = withCustomers(startEdits(RULE_SET), "payslip", "  ");

    expect(toRulesRequest(edits).documents[1]).toEqual({ name: "payslip", onlyFor: null });
  });
});
