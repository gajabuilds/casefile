import { describe, expect, it } from "vitest";

import { caseHref, customerLink, isCustomerAddress, readCaseId } from "@/lib/customerAddress";

const PIPELINE_ID = "pip_01JFSPECIMEN";

describe("isCustomerAddress", () => {
  it("knows the customer's name from the admin's", () => {
    expect(isCustomerAddress("customer.casefile.localhost")).toBe(true);
    expect(isCustomerAddress("admin.casefile.localhost")).toBe(false);
    expect(isCustomerAddress("localhost")).toBe(false);
  });
});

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

describe("customerLink", () => {
  it("opens the pipeline at the customer's name", () => {
    expect(customerLink(PIPELINE_ID, "http://admin.casefile.localhost")).toBe(
      "http://customer.casefile.localhost/?pipeline=pip_01JFSPECIMEN",
    );
  });

  it("keeps the port the admin's address has", () => {
    expect(customerLink(PIPELINE_ID, "http://admin.casefile.localhost:8080")).toBe(
      "http://customer.casefile.localhost:8080/?pipeline=pip_01JFSPECIMEN",
    );
  });

  it("works from an address without the admin's name, such as the dev server's own", () => {
    expect(customerLink(PIPELINE_ID, "http://localhost:5173")).toBe(
      "http://customer.localhost:5173/?pipeline=pip_01JFSPECIMEN",
    );
  });
});
