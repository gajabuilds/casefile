/**
 * The path from an admin's request to an approved pipeline, and where each step stands.
 * The engine answers step 1 at once, then runs step 2 in the background while the app asks
 * where it stands. Step 3 is the admin's review of the sources. Steps 4 and 5 aren't built yet.
 */

/** Where a setup stands, as far as the app can know. */
export type SetupPhase =
  | "ready" // nothing sent yet
  | "checking" // step 1: the engine checks the request is about KYC
  | "researching" // step 1 accepted it; step 2 runs in the background
  | "done" // research found the sources: the pipeline is ready for review
  | "confirmed" // the admin confirmed the sources: the checks are drafted from them next
  | "rejected" // step 1 turned the request down: it isn't about KYC
  | "check_failed" // step 1 couldn't finish: the AI didn't answer
  | "research_failed" // step 2 failed, or the app lost track of it
  | "interrupted"; // the call failed for another reason, so no step is known to be done

/** Why a setup stopped: a code lib/errorMessages.ts has words for, and the engine's reason. */
export type SetupFailure = {
  code: string;
  reason: string | null;
};

/** Where one step stands. */
export type StepState =
  | "waiting"
  | "running"
  | "your_turn" // waiting on the admin, such as the review of the sources
  | "done"
  | "failed"
  | "skipped"
  | "stopped"
  | "later";

/** One step on the path, with its state for the current phase. */
export type SetupStep = {
  number: number;
  title: string;
  description: string;
  state: StepState;
};

const CHECK_STATES: Record<SetupPhase, StepState> = {
  ready: "waiting",
  checking: "running",
  researching: "done",
  done: "done",
  confirmed: "done",
  rejected: "failed",
  check_failed: "failed",
  research_failed: "done",
  interrupted: "stopped",
};

const RESEARCH_STATES: Record<SetupPhase, StepState> = {
  ready: "waiting",
  checking: "waiting",
  researching: "running",
  done: "done",
  confirmed: "done",
  rejected: "skipped",
  check_failed: "skipped",
  research_failed: "failed",
  interrupted: "stopped",
};

const REVIEW_STATES: Record<SetupPhase, StepState> = {
  ready: "waiting",
  checking: "waiting",
  researching: "waiting",
  done: "your_turn",
  confirmed: "done",
  rejected: "skipped",
  check_failed: "skipped",
  research_failed: "skipped",
  interrupted: "stopped",
};

/** Whether the engine is still working on the setup, so the clock runs and the page waits. */
export function isSetupRunning(phase: SetupPhase): boolean {
  return phase === "checking" || phase === "researching";
}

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
      state: REVIEW_STATES[phase],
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
