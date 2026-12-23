import { describe, expect, it } from "vitest";

import { reasonProblem } from "@/lib/caseDecision";

describe("reasonProblem", () => {
  it("asks for a reason when there is none, or only spaces", () => {
    expect(reasonProblem("")).toBe("Write a short reason first.");
    expect(reasonProblem("   ")).toBe("Write a short reason first.");
  });

  it("accepts any words", () => {
    expect(reasonProblem("Same person.")).toBeUndefined();
  });
});
