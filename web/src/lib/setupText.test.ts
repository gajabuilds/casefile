import { describe, expect, it } from "vitest";

import { isSetupRunning, type SetupPhase } from "@/lib/setupSteps";
import { runningNoteFor, setupHeaderFor } from "@/lib/setupText";

const PHASES: SetupPhase[] = [
  "ready",
  "checking",
  "researching",
  "done",
  "saving",
  "save_failed",
  "extracting",
  "extracted",
  "extract_failed",
  "drafting",
  "drafted",
  "approved",
  "draft_failed",
  "rejected",
  "check_failed",
  "research_failed",
  "interrupted",
];

describe("setupHeaderFor", () => {
  it("shows a running header for every phase the engine is working in, and only those", () => {
    for (const phase of PHASES) {
      const isRunningHeader = setupHeaderFor(phase).tone === "running";
      const isWaitingToStart = phase === "ready";

      expect(isRunningHeader).toBe(isSetupRunning(phase) || isWaitingToStart);
    }
  });

  it("says the requirements are ready once step 5 has listed them", () => {
    expect(setupHeaderFor("extracted")).toEqual({
      tone: "done",
      title: "Requirements ready",
      subtitle: "Each area lists what its pages require, quoted, with anything to settle first.",
    });
  });

  it("says the pages are saved when listing their requirements stopped", () => {
    expect(setupHeaderFor("extract_failed").subtitle).toContain("Your pages are saved");
  });
});

describe("runningNoteFor", () => {
  it("explains what the engine does while the requirements are found", () => {
    expect(runningNoteFor("extracting")?.title).toBe(
      "Finding the requirements runs in the background",
    );
  });

  it("has no note once the setup has ended", () => {
    expect(runningNoteFor("extracted")).toBeNull();
  });
});
