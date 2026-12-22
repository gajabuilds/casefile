import { describe, expect, it } from "vitest";

import {
  addedPage,
  areasWithoutPage,
  checkAddedLink,
  hasBlockedPage,
  isEveryPageSaved,
  toReviewRequest,
  withoutArea,
  withoutPage,
  withPage,
} from "@/lib/sourceReview";

const IDENTITY_URL = "https://rulebook.sama.gov.sa/en/identity";
const ADDRESS_URL = "https://www.sama.gov.sa/en/address-rules";

const AREAS = [
  { area: "identity", reason: "Who they are.", sources: [{ url: IDENTITY_URL }] },
  { area: "address", reason: "Where they live.", sources: [] },
];

describe("sourceReview", () => {
  it("removes one area and keeps the others as they were", () => {
    expect(withoutArea(AREAS, "address")).toEqual([AREAS[0]]);
  });

  it("removes one page from its area only", () => {
    const areas = withoutPage(AREAS, "identity", IDENTITY_URL);

    expect(areas.map((area) => area.sources.length)).toEqual([0, 0]);
    expect(areas[0]?.reason).toBe("Who they are.");
  });

  it("adds a page at the end of its area", () => {
    const areas = withPage(AREAS, "address", { url: ADDRESS_URL });

    expect(areas[1]?.sources).toEqual([{ url: ADDRESS_URL }]);
    expect(areas[0]?.sources).toEqual([{ url: IDENTITY_URL }]);
  });

  it("makes an added page the admin's, titled by its link, with nothing read yet", () => {
    expect(addedPage(ADDRESS_URL)).toEqual({
      url: ADDRESS_URL,
      title: ADDRESS_URL,
      reason: null,
      quote: null,
      origin: "admin",
      status: "pending",
      problem: null,
    });
  });

  it("accepts an https link that isn't in the area yet", () => {
    expect(checkAddedLink({ area: "address", sources: [] }, ADDRESS_URL)).toBeNull();
  });

  it.each([
    ["an http link", "http://www.sama.gov.sa/en/rules"],
    ["a link with no scheme", "www.sama.gov.sa/en/rules"],
    ["a link with no site", "https://"],
    ["a link with a space", "https://www.sama.gov.sa/en/two words"],
    ["words", "the SAMA rulebook"],
  ])("asks for a full https address for %s", (_kind, link) => {
    const problem = checkAddedLink({ area: "address", sources: [] }, link);

    expect(problem).toBe("Enter the page's full address, starting with https://");
  });

  it("says when the page is already in the area", () => {
    const identity = { area: "identity", sources: [{ url: IDENTITY_URL }] };

    expect(checkAddedLink(identity, IDENTITY_URL)).toBe("This page is already in this area.");
  });

  it("sends the trimmed description and each area's page links, in order", () => {
    expect(toReviewRequest("  Saudi investors.  ", AREAS)).toEqual({
      summary: "Saudi investors.",
      areas: [
        { area: "identity", sourceUrls: [IDENTITY_URL] },
        { area: "address", sourceUrls: [] },
      ],
    });
  });

  it("names the areas with no page", () => {
    expect(areasWithoutPage(AREAS)).toEqual(["address"]);
  });

  it("knows every page is saved only when each page of each area is", () => {
    const saved = { sources: [{ status: "saved" }] };
    const pending = { sources: [{ status: "saved" }, { status: "pending" }] };

    expect(isEveryPageSaved([saved, { sources: [] }])).toBe(true);
    expect(isEveryPageSaved([saved, pending])).toBe(false);
  });

  it("finds a page step 4 couldn't save, in any area", () => {
    const saved = { sources: [{ status: "saved" }] };
    const blocked = { sources: [{ status: "saved" }, { status: "blocked" }] };

    expect(hasBlockedPage([saved, blocked])).toBe(true);
    expect(hasBlockedPage([saved, { sources: [] }])).toBe(false);
  });
});
