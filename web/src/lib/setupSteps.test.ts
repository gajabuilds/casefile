import { describe, expect, it } from "vitest";

import { isSetupRunning, type SetupPhase, setupSteps } from "@/lib/setupSteps";

function statesIn(phase: SetupPhase) {
  return setupSteps(phase).map((step) => step.state);
}

describe("setupSteps", () => {
  it("lists the seven steps in order", () => {
    const titles = setupSteps("ready").map((step) => step.title);

    expect(titles).toEqual([
      "Check request",
      "Research",
      "Review sources",
      "Save pages",
      "Find requirements",
      "Draft rules",
      "Approve",
    ]);
  });

  it("runs the check first, with research waiting for it", () => {
    expect(statesIn("checking").slice(0, 2)).toEqual(["running", "waiting"]);
  });

  it("marks the check done while research runs in the background", () => {
    expect(statesIn("researching").slice(0, 2)).toEqual(["done", "running"]);
  });

  it("marks both steps done when the setup succeeds", () => {
    expect(statesIn("done").slice(0, 2)).toEqual(["done", "done"]);
  });

  it("fails the check and skips the research when the request is rejected", () => {
    expect(statesIn("rejected").slice(0, 2)).toEqual(["failed", "skipped"]);
  });

  it("fails the check and skips the research when the check can't finish", () => {
    expect(statesIn("check_failed").slice(0, 2)).toEqual(["failed", "skipped"]);
  });

  it("passes the check and fails the research when research fails", () => {
    expect(statesIn("research_failed").slice(0, 2)).toEqual(["done", "failed"]);
  });

  it("claims neither step when the call itself failed", () => {
    expect(statesIn("interrupted").slice(0, 2)).toEqual(["stopped", "stopped"]);
  });

  it("waits for the admin's review once research is done, with the rest waiting", () => {
    expect(statesIn("done").slice(2)).toEqual([
      "your_turn",
      "waiting",
      "waiting",
      "waiting",
      "waiting",
    ]);
  });

  it("marks the review done and runs the saving once the admin confirms the sources", () => {
    expect(statesIn("saving").slice(2, 4)).toEqual(["done", "running"]);
  });

  it("runs the listing of requirements once every page is saved", () => {
    expect(statesIn("extracting").slice(3, 5)).toEqual(["done", "running"]);
  });

  it("marks the requirements done and hands the drafting to the admin once they are listed", () => {
    expect(statesIn("extracted")).toEqual([
      "done",
      "done",
      "done",
      "done",
      "done",
      "your_turn",
      "waiting",
    ]);
  });

  it("runs the drafting, then hands the approval to the admin", () => {
    expect(statesIn("drafting").slice(4)).toEqual(["done", "running", "waiting"]);
    expect(statesIn("drafted").slice(4)).toEqual(["done", "done", "your_turn"]);
  });

  it("marks every step done once the pipeline is approved", () => {
    expect(new Set(statesIn("approved"))).toEqual(new Set(["done"]));
  });

  it("fails the drafting and keeps the requirements when drafting stops", () => {
    expect(statesIn("draft_failed").slice(4)).toEqual(["done", "failed", "waiting"]);
  });

  it("fails the listing and hands the review back, with the pages still saved", () => {
    expect(statesIn("extract_failed").slice(2, 5)).toEqual(["your_turn", "done", "failed"]);
  });

  it("fails the saving and hands the review back when a page can't be saved", () => {
    expect(statesIn("save_failed").slice(2, 4)).toEqual(["your_turn", "failed"]);
  });

  it("skips the review when research fails", () => {
    expect(statesIn("research_failed")[2]).toBe("skipped");
  });
});

describe("isSetupRunning", () => {
  it("is running while the engine checks, researches, reads the pages or drafts the rules", () => {
    expect(isSetupRunning("checking")).toBe(true);
    expect(isSetupRunning("researching")).toBe(true);
    expect(isSetupRunning("saving")).toBe(true);
    expect(isSetupRunning("extracting")).toBe(true);
    expect(isSetupRunning("drafting")).toBe(true);
  });

  it("is not running before anything is sent, or once the setup has ended", () => {
    expect(isSetupRunning("ready")).toBe(false);
    expect(isSetupRunning("done")).toBe(false);
    expect(isSetupRunning("research_failed")).toBe(false);
    expect(isSetupRunning("extracted")).toBe(false);
    expect(isSetupRunning("drafted")).toBe(false);
    expect(isSetupRunning("approved")).toBe(false);
  });
});
