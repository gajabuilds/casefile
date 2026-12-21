import { describe, expect, it } from "vitest";

import { formatAreaName, formatHost } from "@/lib/formatResearch";

describe("formatAreaName", () => {
  it("turns a snake_case area into words, starting with a capital", () => {
    expect(formatAreaName("source_of_funds")).toBe("Source of funds");
  });

  it("keeps a one-word area as a capitalised word", () => {
    expect(formatAreaName("identity")).toBe("Identity");
  });

  it("leaves an empty name empty", () => {
    expect(formatAreaName("")).toBe("");
  });
});

describe("formatHost", () => {
  it("gives the site a page is on", () => {
    expect(formatHost("https://rulebook.sama.gov.sa/en/identity")).toBe("rulebook.sama.gov.sa");
  });

  it("gives the whole link back when it can't be read", () => {
    expect(formatHost("not a link")).toBe("not a link");
  });
});
