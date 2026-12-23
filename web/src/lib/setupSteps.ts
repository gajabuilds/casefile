/**
 * The path from an admin's request to an approved pipeline, and where each step stands.
 * The engine answers step 1 at once, then runs step 2 in the background while the app asks
 * where it stands. Step 3 is the admin's review of the sources. Once they confirm, the rest runs
 * by itself, in the background too: step 4 saves a copy of each page, step 5 lists what each page
 * requires, and step 6 drafts the rules. Step 7 is the admin's approval, which locks them.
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
  | "extracted" // requirements listed before drafting ran by itself: the admin asks for the rules
  | "extract_failed" // listing stopped; the pages stay saved: back to the admin's review
  | "drafting" // step 6 drafts a rule for each requirement, in the background
  | "drafted" // the rules are drafted, for the admin to edit and approve
  | "approved" // the admin approved the rules, so the pipeline is locked
  | "draft_failed" // drafting stopped; the requirements stay listed, to draft again
  | "rejected" // step 1 turned the request down: it isn't about KYC
  | "check_failed" // step 1 couldn't finish: the AI didn't answer
  | "research_failed" // step 2 failed, or the app lost track of it
  | "interrupted"; // the call failed for another reason, so no step is known to be done

/** Why a setup stopped: a code lib/errorMessages.ts has words for, and the engine's reason. */
export type SetupFailure = {
  code: string;
  reason: string | null;
};

/** Drafting the rules, as the pipeline's page offers it: starting it, and why it didn't start. */
export type RuleDrafting = {
  isStarting: boolean;
  startFailure: SetupFailure | null;
  start: () => void;
};

/** Where one step stands. */
export type StepState =
  | "waiting"
  | "running"
  | "your_turn" // waiting on the admin, such as the review of the sources
  | "done"
  | "failed"
  | "skipped"
  | "stopped";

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
    description: "Casefile lists what each saved page requires, then notes what to settle.",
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
 * Each phase's state for the seven steps, in order: Check request, Research, Review sources, Save
 * pages, Find requirements, Draft rules and Approve.
 */
const STEP_STATES: Record<SetupPhase, StepState[]> = {
  ready: ["waiting", "waiting", "waiting", "waiting", "waiting", "waiting", "waiting"],
  checking: ["running", "waiting", "waiting", "waiting", "waiting", "waiting", "waiting"],
  researching: ["done", "running", "waiting", "waiting", "waiting", "waiting", "waiting"],
  done: ["done", "done", "your_turn", "waiting", "waiting", "waiting", "waiting"],
  saving: ["done", "done", "done", "running", "waiting", "waiting", "waiting"],
  save_failed: ["done", "done", "your_turn", "failed", "waiting", "waiting", "waiting"],
  extracting: ["done", "done", "done", "done", "running", "waiting", "waiting"],
  extracted: ["done", "done", "done", "done", "done", "your_turn", "waiting"],
  extract_failed: ["done", "done", "your_turn", "done", "failed", "waiting", "waiting"],
  drafting: ["done", "done", "done", "done", "done", "running", "waiting"],
  drafted: ["done", "done", "done", "done", "done", "done", "your_turn"],
  approved: ["done", "done", "done", "done", "done", "done", "done"],
  draft_failed: ["done", "done", "done", "done", "done", "failed", "waiting"],
  rejected: ["failed", "skipped", "skipped", "skipped", "skipped", "skipped", "skipped"],
  check_failed: ["failed", "skipped", "skipped", "skipped", "skipped", "skipped", "skipped"],
  research_failed: ["done", "failed", "skipped", "skipped", "skipped", "skipped", "skipped"],
  interrupted: ["stopped", "stopped", "stopped", "stopped", "stopped", "stopped", "stopped"],
};

const RUNNING_PHASES: SetupPhase[] = [
  "checking",
  "researching",
  "saving",
  "extracting",
  "drafting",
];

/** Whether the engine is still working on the setup, so the clock runs and the page waits. */
export function isSetupRunning(phase: SetupPhase): boolean {
  return RUNNING_PHASES.includes(phase);
}

/** The seven steps of setting up a pipeline, each with its state in this phase. */
export function setupSteps(phase: SetupPhase): SetupStep[] {
  const states = STEP_STATES[phase];

  return STEPS.map((step, index) => ({ ...step, state: states[index] ?? "waiting" }));
}
