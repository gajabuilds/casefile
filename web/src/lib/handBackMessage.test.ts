import { describe, expect, it } from "vitest";

import { extractErrorMessage, saveErrorMessage } from "@/lib/errorMessages";
import { handBackMessage } from "@/lib/handBackMessage";

const INTERRUPTED = { code: "interrupted", reason: null };

describe("handBackMessage", () => {
  it("says the saving stopped, or the listing, by the step that handed the sources back", () => {
    expect(handBackMessage("save_failed", INTERRUPTED)).toEqual(saveErrorMessage("interrupted"));
    expect(handBackMessage("extract_failed", INTERRUPTED)).toEqual(
      extractErrorMessage("interrupted"),
    );
  });

  it("says nothing on the first review, when nothing went wrong", () => {
    expect(handBackMessage("done", null)).toBeNull();
  });
});
