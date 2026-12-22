/**
 * The path from an admin's request to an approved pipeline, and where each step stands.
 * The engine answers step 1 at once, then runs step 2 in the background while the app asks
 * where it stands. Step 3 is the admin's review of the sources. Once they confirm, step 4 saves a
 * copy of each page, and step 5 lists what each page requires, in the background too. Steps 6
 * and 7 aren't built yet.
 */

/** Where a setup stands, as far as the app can know. */
export type SetupPhase =
  | "ready" // nothing sent yet
  | "checking" // step 1: the engine checks the request is about KYC
  | "researching" // step 1 accepted it; step 2 runs in the background
  | "done" // research found the sources: the pipeline is ready for review
  | "saving" // the admin confirmed the sources; step 4 saves a copy of each page
  | "save_failed" // a page couldn't be saved, or the saving stopped: back to the admin's review
  | "extracting" // every page is saved; step 5 lists what each area's pages require
  | "extracted" // each area lists its requirements: the checks are drafted from them next
  | "extract_failed" // listing stopped; the pages stay saved: back to the admin's review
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

type StepText = Omit<SetupStep, "state">;

const STEPS: StepText[] = [
  {
    number: 1,
    title: "Check request",
    description: "Make sure the request describes a KYC process.",
  },
  {
    number: 2,
    title: "Research",
    description: "Pick the KYC areas, search official sites and choose a page for each.",
  },
  {
    number: 3,
    title: "Review sources",
    description: "You keep, remove or add the pages the checks will cite.",
  },
  {
    number: 4,
    title: "Save pages",
    description: "Casefile keeps a copy of each page, so every quote can be checked later.",
  },
  {
    number: 5,
    title: "Find requirements",
    description: "Casefile reads each saved page and lists what it requires, in its own words.",
  },
  {
    number: 6,
    title: "Draft rules",
    description: "Casefile drafts each check from a requirement and quotes it.",
  },
  {
    number: 7,
    title: "Approve",
    description: "Nothing runs on a customer until you approve the pipeline.",
  },
];

/**
 * Each phase's state for the steps built so far, in order: Check request, Research, Review
 * sources, Save pages and Find requirements. The steps after them are for later in every phase.
 */
const STEP_STATES: Record<SetupPhase, StepState[]> = {
  ready: ["waiting", "waiting", "waiting", "waiting", "waiting"],
  checking: ["running", "waiting", "waiting", "waiting", "waiting"],
  researching: ["done", "running", "waiting", "waiting", "waiting"],
  done: ["done", "done", "your_turn", "waiting", "waiting"],
  saving: ["done", "done", "done", "running", "waiting"],
  save_failed: ["done", "done", "your_turn", "failed", "waiting"],
  extracting: ["done", "done", "done", "done", "running"],
  extracted: ["done", "done", "done", "done", "done"],
  extract_failed: ["done", "done", "your_turn", "done", "failed"],
  rejected: ["failed", "skipped", "skipped", "skipped", "skipped"],
  check_failed: ["failed", "skipped", "skipped", "skipped", "skipped"],
  research_failed: ["done", "failed", "skipped", "skipped", "skipped"],
  interrupted: ["stopped", "stopped", "stopped", "stopped", "stopped"],
};

const RUNNING_PHASES: SetupPhase[] = ["checking", "researching", "saving", "extracting"];

/** Whether the engine is still working on the setup, so the clock runs and the page waits. */
export function isSetupRunning(phase: SetupPhase): boolean {
  return RUNNING_PHASES.includes(phase);
}

/** The seven steps of setting up a pipeline, each with its state in this phase. */
export function setupSteps(phase: SetupPhase): SetupStep[] {
  const states = STEP_STATES[phase];

  return STEPS.map((step, index) => ({ ...step, state: states[index] ?? "later" }));
}
