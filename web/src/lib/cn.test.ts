import { describe, expect, it } from "vitest";

import { cn } from "@/lib/cn";

describe("cn", () => {
  it("keeps a named text style next to a text colour", () => {
    expect(cn("text-small", "text-muted")).toBe("text-small text-muted");
  });

  it("lets a later text style win over an earlier one", () => {
    expect(cn("text-body", "text-caption")).toBe("text-caption");
  });

  it("drops empty values, as a false condition gives", () => {
    expect(cn("rounded-md", false, null, undefined)).toBe("rounded-md");
  });
});
