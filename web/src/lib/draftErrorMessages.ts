/**
 * Plain words for why drafting a pipeline's rules stopped, or didn't start. Codes it doesn't list
 * read as they do anywhere else, from lib/errorMessages.ts.
 */

import { type ErrorMessage, errorMessageFor } from "@/lib/errorMessages";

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
  conflict: {
    title: "This pipeline changed",
    action: "It changed after you opened it, perhaps in another tab. Reload the page to see it.",
  },
};

/** What the admin reads when drafting the rules stops, or doesn't start. */
export function draftErrorMessage(code: string): ErrorMessage {
  return DRAFT_MESSAGES[code] ?? errorMessageFor(code);
}
