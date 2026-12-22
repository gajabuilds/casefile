import { describe, expect, it } from "vitest";

import {
  errorMessageFor,
  extractErrorMessage,
  reviewErrorMessage,
  saveErrorMessage,
} from "@/lib/errorMessages";

const KNOWN_CODES = [
  "request_rejected",
  "invalid_fields",
  "upstream_failed",
  "engine_error",
  "network_error",
  "not_found",
  "conflict",
  "ai_unavailable",
  "search_unavailable",
  "interrupted",
];

describe("errorMessageFor", () => {
  it("has words for every code the API client raises", () => {
    for (const code of KNOWN_CODES) {
      expect(errorMessageFor(code).title).not.toBe("Something went wrong");
    }
  });

  it("tells the user the request was fine when the AI or the search fails", () => {
    expect(errorMessageFor("upstream_failed").action).toMatch(/request was fine/);
    expect(errorMessageFor("ai_unavailable").action).toMatch(/request was fine/);
    expect(errorMessageFor("search_unavailable").action).toMatch(/request was fine/);
  });

  it("still says what to do for a code it doesn't know", () => {
    const message = errorMessageFor("brand_new_code");

    expect(message.title).toBe("Something went wrong");
    expect(message.action).toMatch(/Try again/);
  });

  it("words a review the engine turned down as the admin's to fix", () => {
    expect(reviewErrorMessage("request_rejected").title).toBe("The sources weren't accepted");
  });

  it("says the pipeline changed when the review meets a conflict", () => {
    expect(reviewErrorMessage("conflict").title).toBe("This pipeline changed");
  });

  it("words any other review failure as it reads anywhere else", () => {
    expect(reviewErrorMessage("network_error")).toEqual(errorMessageFor("network_error"));
  });
});

describe("extractErrorMessage", () => {
  it("tells the admin their pages are saved, so confirming again only lists the requirements", () => {
    const message = extractErrorMessage("ai_unavailable");

    expect(message.title).toBe("The requirements weren't listed");
    expect(message.action).toMatch(/Your pages are saved: confirm the sources again/);
  });

  it("words a code it doesn't know as it reads anywhere else", () => {
    expect(extractErrorMessage("not_found")).toEqual(errorMessageFor("not_found"));
  });
});

describe("saveErrorMessage", () => {
  it("asks the admin to fix a page that couldn't be saved, then confirm again", () => {
    const message = saveErrorMessage("pages_blocked");

    expect(message.title).toBe("Some pages couldn't be saved");
    expect(message.action).toMatch(/confirm the sources again/);
  });

  it("tells the admin their sources are kept when the page reader didn't answer", () => {
    expect(saveErrorMessage("search_unavailable").action).toMatch(/as you left them/);
  });

  it("words a code it doesn't know as it reads anywhere else", () => {
    expect(saveErrorMessage("not_found")).toEqual(errorMessageFor("not_found"));
  });
});
