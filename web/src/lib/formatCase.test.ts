import { describe, expect, it } from "vitest";

import { formatCustomerGroups, summarizeFindings } from "@/lib/formatCase";
import { FAILED_FINDING, PASSED_FINDING } from "@/test/resultsHandlers";

describe("summarizeFindings", () => {
  it("counts what passed, and what a person must look at", () => {
    const unsure = { ...FAILED_FINDING, status: "review" as const };

    expect(summarizeFindings([PASSED_FINDING, FAILED_FINDING])).toBe("1 passed, 1 needs a look");
    expect(summarizeFindings([PASSED_FINDING, FAILED_FINDING, unsure])).toBe(
      "1 passed, 2 need a look",
    );
  });

  it("says so when everything passed", () => {
    expect(summarizeFindings([PASSED_FINDING, PASSED_FINDING])).toBe(
      "2 checks passed, nothing needs a look",
    );
  });
});

describe("formatCustomerGroups", () => {
  it("names each kind of customer, or none when the pipeline has no kinds", () => {
    expect(formatCustomerGroups(["Foreign residents", "Employees"])).toBe(
      "Foreign residents, Employees",
    );
    expect(formatCustomerGroups([])).toBeNull();
  });
});
