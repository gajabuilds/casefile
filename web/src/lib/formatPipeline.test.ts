import { describe, expect, it } from "vitest";

import { formatCreatedAt, formatDate, formatPipelineStatus } from "@/lib/formatPipeline";

describe("formatPipelineStatus", () => {
  it("names each status the engine gives in plain words", () => {
    expect(formatPipelineStatus("researching")).toBe("Researching");
    expect(formatPipelineStatus("sources_ready")).toBe("Sources ready");
    expect(formatPipelineStatus("drafting")).toBe("Drafting rules");
    expect(formatPipelineStatus("draft")).toBe("Rules drafted");
    expect(formatPipelineStatus("approved")).toBe("Approved");
    expect(formatPipelineStatus("failed")).toBe("Failed");
  });

  it("still reads as words for a status it doesn't know", () => {
    expect(formatPipelineStatus("rules_approved")).toBe("Rules approved");
  });
});

describe("formatDate", () => {
  it("gives the day alone, in the locale and time zone asked for", () => {
    expect(formatDate("2026-12-23T22:30:00Z", "en-GB", "UTC")).toBe("23 Dec 2026");
    expect(formatDate("2026-12-23T22:30:00Z", "en-GB", "Asia/Riyadh")).toBe("24 Dec 2026");
  });
});

describe("formatCreatedAt", () => {
  it("gives the date and time, short, in the locale and time zone asked for", () => {
    expect(formatCreatedAt("2026-12-20T09:30:00Z", "en-GB", "UTC")).toBe("20 Dec 2026, 09:30");
  });

  it("moves the time into the time zone asked for", () => {
    expect(formatCreatedAt("2026-12-20T09:30:00Z", "en-GB", "Asia/Riyadh")).toBe(
      "20 Dec 2026, 12:30",
    );
  });

  it("reads the engine's times, which carry microseconds", () => {
    expect(formatCreatedAt("2026-12-22T06:33:06.575250Z", "en-GB", "UTC")).toBe(
      "22 Dec 2026, 06:33",
    );
  });
});
