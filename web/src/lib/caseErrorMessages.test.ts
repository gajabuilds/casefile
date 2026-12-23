import { describe, expect, it } from "vitest";

import { caseErrorMessage, NOT_OPEN_MESSAGE } from "@/lib/caseErrorMessages";

describe("caseErrorMessage", () => {
  it("says a pipeline that isn't approved isn't open yet", () => {
    expect(caseErrorMessage("conflict")).toEqual(NOT_OPEN_MESSAGE);
  });

  it("tells the customer what to do about a code it doesn't know", () => {
    const message = caseErrorMessage("something_new");

    expect(message.title).toBe("Something went wrong");
    expect(message.action).toContain("Try again");
  });
});
