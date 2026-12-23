/**
 * Plain words for why drafting a pipeline's rules stopped, or didn't start, and why the admin's
 * edits or approval of them weren't saved. Codes it doesn't list read as they do anywhere else,
 * from lib/errorMessages.ts.
 */

import { type ErrorMessage, errorMessageFor } from "@/lib/errorMessages";

const PIPELINE_CHANGED: ErrorMessage = {
  title: "This pipeline changed",
  action: "It changed after you opened it, perhaps in another tab. Reload the page to see it.",
};

// Drafting the rules hands the requirements back for these reasons, or doesn't start. The
// requirements stay listed, so drafting again only drafts the rules again.
const DRAFT_MESSAGES: Record<string, ErrorMessage> = {
  ai_unavailable: {
    title: "The rules weren't drafted",
    action: "The AI gave no usable answer. Your requirements are kept: draft the rules again.",
  },
  interrupted: {
    title: "Drafting the rules was cut short",
    action: "The engine restarted before it finished. Draft the rules again.",
  },
  engine_error: {
    title: "Drafting the rules hit a problem",
    action: "Draft the rules again. If it keeps failing, ask a developer to check the logs.",
  },
  conflict: PIPELINE_CHANGED,
};

/** What the admin reads when drafting the rules stops, or doesn't start. */
export function draftErrorMessage(code: string): ErrorMessage {
  return DRAFT_MESSAGES[code] ?? errorMessageFor(code);
}

// Saving the admin's edits, or approving the rules, fails for its own reasons.
const RULE_REVIEW_MESSAGES: Record<string, ErrorMessage> = {
  request_rejected: {
    title: "The rules weren't accepted",
    action: "Fix what the reason says, then try again.",
  },
  invalid_fields: {
    title: "The rules weren't accepted",
    action: "Check each number, then save again.",
  },
  conflict: PIPELINE_CHANGED,
};

/** What the admin reads when saving their edits to the rules, or approving them, fails. */
export function ruleReviewErrorMessage(code: string): ErrorMessage {
  return RULE_REVIEW_MESSAGES[code] ?? errorMessageFor(code);
}
