import { describe, expect, it } from "vitest";

import { customerLink, isCustomerAddress } from "@/lib/customerAddress";

const PIPELINE_ID = "pip_01JFSPECIMEN";

describe("isCustomerAddress", () => {
  it("knows the customer's name from the admin's", () => {
    expect(isCustomerAddress("customer.casefile.localhost")).toBe(true);
    expect(isCustomerAddress("admin.casefile.localhost")).toBe(false);
    expect(isCustomerAddress("localhost")).toBe(false);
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
