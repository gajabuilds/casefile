/**
 * The path from an admin's request to an approved pipeline, and where each step stands.
 * The engine runs steps 1 and 2 in one call and reports only when both are over, so the
 * two always change together. Steps 3 to 5 aren't built yet.
 */

/** Where a setup stands, as far as the app can know. */
export type SetupPhase =
  | "ready" // nothing sent yet
  | "running" // the engine is checking and researching
  | "done" // both steps finished: the pipeline exists
  | "rejected" // step 1 turned the request down: it isn't about KYC
  | "research_failed" // step 2 failed: the AI or the web search didn't finish
  | "interrupted"; // the call failed for another reason, so neither step is known to be done

/** Where one step stands. */
export type StepState = "waiting" | "running" | "done" | "failed" | "skipped" | "stopped" | "later";

/** One step on the path, with its state for the current phase. */
export type SetupStep = {
  number: number;
  title: string;
  description: string;
  state: StepState;
};

const CHECK_STATES: Record<SetupPhase, StepState> = {
  ready: "waiting",
  running: "running",
  done: "done",
  rejected: "failed",
  research_failed: "done",
  interrupted: "stopped",
};

const RESEARCH_STATES: Record<SetupPhase, StepState> = {
  ready: "waiting",
  running: "running",
  done: "done",
  rejected: "skipped",
  research_failed: "failed",
  interrupted: "stopped",
};

/** The five steps of setting up a pipeline, each with its state in this phase. */
export function setupSteps(phase: SetupPhase): SetupStep[] {
  return [
    {
      number: 1,
      title: "Check request",
      description: "Make sure the request describes a KYC process.",
      state: CHECK_STATES[phase],
    },
    {
      number: 2,
      title: "Research",
      description: "Pick the KYC areas, search official sites and choose a page for each.",
      state: RESEARCH_STATES[phase],
    },
    {
      number: 3,
      title: "Review sources",
      description: "You keep, remove or add the pages the checks will cite.",
      state: "later",
    },
    {
      number: 4,
      title: "Draft rules",
      description: "Casefile drafts each check from a page and quotes it.",
      state: "later",
    },
    {
      number: 5,
      title: "Approve",
      description: "Nothing runs on a customer until you approve the pipeline.",
      state: "later",
    },
  ];
}
