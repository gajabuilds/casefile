import { describe, expect, it } from "vitest";

import { formatAreaName, formatHost, formatPageProblem } from "@/lib/formatResearch";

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

describe("formatPageProblem", () => {
  it("says why a page couldn't be saved, and what to do", () => {
    expect(formatPageProblem("unreachable")).toMatch(/couldn't be opened/);
    expect(formatPageProblem("too_short")).toMatch(/too little text/);
    expect(formatPageProblem("too_long")).toMatch(/too long to read in full/);
  });

  it("gives a general reason for a problem it doesn't know, or none", () => {
    expect(formatPageProblem("paywalled")).toBe("The page couldn't be saved.");
    expect(formatPageProblem(null)).toBe("The page couldn't be saved.");
  });
});
