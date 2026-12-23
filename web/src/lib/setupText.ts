/**
 * What the setup card says in each phase: its header, how it stands and what is happening, and
 * a note on what the engine does while the admin waits.
 */

import type { SetupPhase } from "@/lib/setupSteps";

/** How the setup stands: the header's icon and colour follow it. */
export type HeaderTone = "running" | "done" | "failed";

/** The header's tone, title and subtitle for one phase. */
export type SetupHeaderText = {
  tone: HeaderTone;
  title: string;
  subtitle: string;
};

/** What the engine does in the background while the admin waits. */
export type RunningNote = {
  title: string;
  text: string;
};

const CHECKING: SetupHeaderText = {
  tone: "running",
  title: "Checking your request",
  subtitle: "A few seconds. Keep this page open.",
};

const HEADERS: Record<SetupPhase, SetupHeaderText> = {
  ready: CHECKING,
  checking: CHECKING,
  researching: {
    tone: "running",
    title: "Researching official sources",
    subtitle: "Usually a minute or two. It carries on if you leave this page.",
  },
  done: {
    tone: "done",
    title: "Sources ready for your review",
    subtitle: "Research found the KYC areas and official pages. Check them below.",
  },
  saving: {
    tone: "running",
    title: "Saving the pages",
    subtitle: "Usually a few seconds. It carries on if you leave this page.",
  },
  save_failed: {
    tone: "failed",
    title: "Pages not saved yet",
    subtitle: "Saving stopped before every page had a copy. See why below, then confirm again.",
  },
  extracting: {
    tone: "running",
    title: "Finding the requirements",
    subtitle: "A minute or two for long pages. It carries on if you leave this page.",
  },
  extracted: {
    tone: "done",
    title: "Requirements ready",
    subtitle: "Each area lists what its pages require, quoted, with anything to settle first.",
  },
  extract_failed: {
    tone: "failed",
    title: "Requirements not listed yet",
    subtitle: "Your pages are saved, but listing what they require stopped. See why below.",
  },
  drafting: {
    tone: "running",
    title: "Drafting the rules",
    subtitle: "Usually under a minute. It carries on if you leave this page.",
  },
  drafted: {
    tone: "done",
    title: "Rules drafted",
    subtitle: "Each requirement a check can test has a rule that quotes it. Read them below.",
  },
  approved: {
    tone: "done",
    title: "Pipeline approved",
    subtitle: "You approved its rules, so nothing about it changes from now on.",
  },
  draft_failed: {
    tone: "failed",
    title: "Rules not drafted yet",
    subtitle: "Your requirements are kept, but drafting stopped. See why below.",
  },
  rejected: {
    tone: "failed",
    title: "Request not accepted",
    subtitle: "Step 1 found the request isn't about KYC, so research didn't run.",
  },
  check_failed: {
    tone: "failed",
    title: "Setup stopped at the check",
    subtitle: "Step 1 couldn't finish checking the request, so research didn't run.",
  },
  research_failed: {
    tone: "failed",
    title: "Setup stopped at research",
    subtitle: "The request passed step 1. Step 2 stopped before it finished.",
  },
  interrupted: {
    tone: "failed",
    title: "Setup stopped",
    subtitle: "The engine didn't answer, so no step is known to be done.",
  },
};

const CHECKING_NOTE: RunningNote = {
  title: "Research starts once the request is accepted",
  text: "A request that isn't about KYC is turned down here, and nothing is saved.",
};

// Only the phases where the admin waits have a note. The others show how the setup ended.
const RUNNING_NOTES: Partial<Record<SetupPhase, RunningNote>> = {
  ready: CHECKING_NOTE,
  checking: CHECKING_NOTE,
  researching: {
    title: "Research runs in the background",
    text: "The request is saved. This page updates by itself as research goes.",
  },
  saving: {
    title: "Saving runs in the background",
    text: "Casefile reads and saves each page you confirmed. This page updates by itself.",
  },
  extracting: {
    title: "Finding the requirements runs in the background",
    text: "Casefile lists what each saved page requires and fixes its own mistakes. Then it drafts the rules, with nothing to click.",
  },
  drafting: {
    title: "Drafting runs in the background",
    text: "Casefile turns each requirement into a check, and code tests that each one fits. This page updates by itself.",
  },
};

/** The header for a phase. */
export function setupHeaderFor(phase: SetupPhase): SetupHeaderText {
  return HEADERS[phase];
}

/** The note for a phase where the admin waits on the engine; null once the setup has ended. */
export function runningNoteFor(phase: SetupPhase): RunningNote | null {
  return RUNNING_NOTES[phase] ?? null;
}
