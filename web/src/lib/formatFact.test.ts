import { describe, expect, it } from "vitest";

import { formatEvidence, formatFactValue } from "@/lib/formatFact";
import { EXPIRY_DATE, MISSING_NAME } from "@/test/facts";

describe("formatFactValue", () => {
  it("writes a date for the reader, on the day the document says", () => {
    expect(formatFactValue(EXPIRY_DATE, "en-GB")).toBe("30 Nov 2027");
  });

  it("groups a number's digits", () => {
    const balance = { ...EXPIRY_DATE, kind: "number" as const, value: "22900.50" };

    expect(formatFactValue(balance, "en-GB")).toBe("22,900.5");
  });

  it("keeps text in the document's own words", () => {
    const name = { ...EXPIRY_DATE, kind: "text" as const, value: "Ahmed Samir Hassan" };

    expect(formatFactValue(name)).toBe("Ahmed Samir Hassan");
  });

  it("says when the document doesn't show the fact", () => {
    expect(formatFactValue(MISSING_NAME)).toBe("Not found on this document");
  });
});

describe("formatEvidence", () => {
  it("gives the page and the exact words", () => {
    expect(formatEvidence(EXPIRY_DATE)).toBe("Page 1 · “Expiry date 30 November 2027”");
  });

  it("says when a photo's words couldn't be double-checked", () => {
    const fromPhoto = { ...EXPIRY_DATE, status: "unverified" as const };

    expect(formatEvidence(fromPhoto)).toContain("Page 1 · not double-checked · ");
  });

  it("doesn't repeat a value that is already in the document's words", () => {
    const value = "I undertake that the data is correct.";
    const undertaking = { ...EXPIRY_DATE, kind: "text" as const, value, quote: `2. ${value}` };

    expect(formatEvidence(undertaking)).toBe("Page 1");
  });

  it("gives nothing for a fact that wasn't found", () => {
    expect(formatEvidence(MISSING_NAME)).toBeNull();
  });
});
