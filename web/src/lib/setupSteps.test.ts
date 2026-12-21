import { describe, expect, it } from "vitest";

import { type SetupPhase, setupSteps } from "@/lib/setupSteps";

function statesIn(phase: SetupPhase) {
  return setupSteps(phase).map((step) => step.state);
}

describe("setupSteps", () => {
  it("lists the five steps in order", () => {
    const titles = setupSteps("ready").map((step) => step.title);

    expect(titles).toEqual([
      "Check request",
      "Research",
      "Review sources",
      "Draft rules",
      "Approve",
    ]);
  });

  it("runs the check and the research together, since the engine reports them together", () => {
    expect(statesIn("running").slice(0, 2)).toEqual(["running", "running"]);
  });

  it("marks both steps done when the setup succeeds", () => {
    expect(statesIn("done").slice(0, 2)).toEqual(["done", "done"]);
  });

  it("fails the check and skips the research when the request is rejected", () => {
    expect(statesIn("rejected").slice(0, 2)).toEqual(["failed", "skipped"]);
  });

  it("passes the check and fails the research when research fails", () => {
    expect(statesIn("research_failed").slice(0, 2)).toEqual(["done", "failed"]);
  });

  it("claims neither step when the call itself failed", () => {
    expect(statesIn("interrupted").slice(0, 2)).toEqual(["stopped", "stopped"]);
  });

  it("keeps the last three steps for later in every phase", () => {
    expect(statesIn("done").slice(2)).toEqual(["later", "later", "later"]);
  });
});
