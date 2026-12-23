import { describe, expect, it } from "vitest";

import { draftErrorMessage, ruleReviewErrorMessage } from "@/lib/draftErrorMessages";
import { errorMessageFor } from "@/lib/errorMessages";

describe("draftErrorMessage", () => {
  it("tells the admin their requirements are kept, so they can draft again", () => {
    const message = draftErrorMessage("ai_unavailable");

    expect(message.title).toBe("The rules weren't drafted");
    expect(message.action).toMatch(/Your requirements are kept: draft the rules again/);
  });

  it("says the pipeline changed when drafting meets a conflict", () => {
    expect(draftErrorMessage("conflict").title).toBe("This pipeline changed");
  });

  it("words a code it doesn't know as it reads anywhere else", () => {
    expect(draftErrorMessage("not_found")).toEqual(errorMessageFor("not_found"));
  });
});

describe("ruleReviewErrorMessage", () => {
  it("says the rules weren't accepted when the engine turns an edit down", () => {
    expect(ruleReviewErrorMessage("request_rejected").title).toBe("The rules weren't accepted");
  });

  it("says the pipeline changed when it was approved in another tab", () => {
    expect(ruleReviewErrorMessage("conflict").title).toBe("This pipeline changed");
  });

  it("words a code it doesn't know as it reads anywhere else", () => {
    expect(ruleReviewErrorMessage("network_error")).toEqual(errorMessageFor("network_error"));
  });
});
