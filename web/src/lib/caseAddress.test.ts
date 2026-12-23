import { describe, expect, it } from "vitest";

import { caseHref, CASES_HREF, isCasesList, readCaseId } from "@/lib/caseAddress";

describe("readCaseId", () => {
  it("reads back the case an address was made for", () => {
    const href = caseHref("case_01JFSPECIMEN");
    const search = href.slice(href.indexOf("?"));

    expect(href).toBe("/?case=case_01JFSPECIMEN");
    expect(readCaseId(search)).toBe("case_01JFSPECIMEN");
  });

  it("names no case when the address has none, or leaves it empty", () => {
    expect(readCaseId("")).toBeNull();
    expect(readCaseId("?pipeline=pip_01JFSPECIMEN")).toBeNull();
    expect(readCaseId("?case=")).toBeNull();
  });
});

describe("isCasesList", () => {
  it("knows the list of cases from every other address", () => {
    expect(isCasesList(CASES_HREF.slice(1))).toBe(true);
    expect(isCasesList("")).toBe(false);
    expect(isCasesList("?case=case_01JFSPECIMEN")).toBe(false);
  });
});
