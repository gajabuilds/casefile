/** Why reading the pages handed the sources back to the admin, in the words of the step it stopped. */

import { type ErrorMessage, extractErrorMessage, saveErrorMessage } from "@/lib/errorMessages";
import type { SetupFailure, SetupPhase } from "@/lib/setupSteps";

/** What the admin reads when the sources come back to them; null when nothing went wrong. */
export function handBackMessage(
  phase: SetupPhase,
  failure: SetupFailure | null,
): ErrorMessage | null {
  if (failure === null) {
    return null;
  }

  if (phase === "save_failed") {
    return saveErrorMessage(failure.code);
  }

  if (phase === "extract_failed") {
    return extractErrorMessage(failure.code);
  }

  return null;
}
