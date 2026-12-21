import { describe, expect, it } from "vitest";

import { errorMessageFor } from "@/lib/errorMessages";

const KNOWN_CODES = [
  "request_rejected",
  "invalid_fields",
  "upstream_failed",
  "engine_error",
  "network_error",
];

describe("errorMessageFor", () => {
  it("has words for every code the API client raises", () => {
    for (const code of KNOWN_CODES) {
      expect(errorMessageFor(code).title).not.toBe("Something went wrong");
    }
  });

  it("tells the user the request was fine when research fails", () => {
    expect(errorMessageFor("upstream_failed").action).toMatch(/request was fine/);
  });

  it("still says what to do for a code it doesn't know", () => {
    const message = errorMessageFor("brand_new_code");

    expect(message.title).toBe("Something went wrong");
    expect(message.action).toMatch(/Try again/);
  });
});
