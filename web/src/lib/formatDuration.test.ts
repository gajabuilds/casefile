import { describe, expect, it } from "vitest";

import { formatDuration } from "@/lib/formatDuration";

describe("formatDuration", () => {
  it("pads seconds under ten with a zero", () => {
    expect(formatDuration(7)).toBe("0:07");
  });

  it("carries whole minutes over", () => {
    expect(formatDuration(65)).toBe("1:05");
  });

  it("drops parts of a second", () => {
    expect(formatDuration(59.9)).toBe("0:59");
  });

  it("shows zero for a negative time instead of a nonsense value", () => {
    expect(formatDuration(-3)).toBe("0:00");
  });
});
