import { describe, expect, it } from "vitest";

import {
  caseErrorMessage,
  NOT_OPEN_MESSAGE,
  submitErrorMessage,
  uploadErrorMessage,
} from "@/lib/caseErrorMessages";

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

describe("uploadErrorMessage", () => {
  it("shows the engine's own reason when it refused the file", () => {
    const reason = "Only PDF, JPG and PNG files can be uploaded.";

    expect(uploadErrorMessage("request_rejected", reason)).toBe(reason);
  });

  it("tells the customer to check their connection when the engine can't be reached", () => {
    expect(uploadErrorMessage("network_error", null)).toContain("Check your connection");
  });

  it("tells the customer to try again for any other failure", () => {
    expect(uploadErrorMessage("engine_error", null)).toContain("Try again");
  });
});

describe("submitErrorMessage", () => {
  it("tells the customer to check their connection when the engine can't be reached", () => {
    expect(submitErrorMessage("network_error")).toContain("Check your connection");
  });

  it("tells the customer to try again for any other failure", () => {
    expect(submitErrorMessage("engine_error")).toContain("Try again");
  });
});
