import { describe, expect, it } from "vitest";

import {
  formatAreaName,
  formatHost,
  formatPageProblem,
  formatPageTitle,
  plural,
} from "@/lib/formatResearch";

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

describe("formatPageTitle", () => {
  it("keeps a page's own title", () => {
    const title = formatPageTitle("Customer identification | SAMA", "https://sama.gov.sa/en/id");

    expect(title).toBe("Customer identification | SAMA");
  });

  it("turns a title that is only a PDF's link into its file name in words", () => {
    const link = "https://www.mas.gov.sg/media/strengthening-fi-cft-controls.pdf";

    const title = formatPageTitle(link, link);

    expect(title).toBe("Strengthening fi cft controls (PDF)");
  });

  it("shows the site for a title that is only a link with no file name", () => {
    const title = formatPageTitle("https://www.mas.gov.sg/", "https://www.mas.gov.sg/");

    expect(title).toBe("www.mas.gov.sg");
  });
});

describe("plural", () => {
  it("names one thing in the singular and others in the plural", () => {
    expect(plural(1, "requirement")).toBe("1 requirement");
    expect(plural(3, "requirement")).toBe("3 requirements");
  });
});
