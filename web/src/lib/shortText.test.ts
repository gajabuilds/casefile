import { describe, expect, it } from "vitest";

import { isLongText, SHORT_TEXT_MAX_CHARACTERS } from "@/lib/shortText";

describe("isLongText", () => {
  it("is false for a text that fits in two lines", () => {
    const text = "a".repeat(SHORT_TEXT_MAX_CHARACTERS);

    expect(isLongText(text)).toBe(false);
  });

  it("is true for a text that runs past two lines", () => {
    const text = "a".repeat(SHORT_TEXT_MAX_CHARACTERS + 1);

    expect(isLongText(text)).toBe(true);
  });
});
