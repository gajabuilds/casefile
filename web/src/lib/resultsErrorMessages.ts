/** Plain words for what can fail on the admin's Cases and Results pages. */

import { type ErrorMessage, errorMessageFor } from "@/lib/errorMessages";

// Reading or deciding a case fails for its own reasons; other codes read as anywhere else.
const MESSAGES: Record<string, ErrorMessage> = {
  not_found: {
    title: "This case doesn't exist",
    action: "The link may be old or mistyped. Go back to Cases and open one from the list.",
  },
  conflict: {
    title: "This case can't be decided now",
    action: "It changed after you opened it, perhaps in another tab. The page shows it as it is.",
  },
  invalid_fields: {
    title: "The decision wasn't saved",
    action: "Write a reason, then try again.",
  },
};

/** What the admin reads when a case can't be read, or a decision can't be saved. */
export function resultsErrorMessage(code: string): ErrorMessage {
  return MESSAGES[code] ?? errorMessageFor(code);
}
