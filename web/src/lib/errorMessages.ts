/**
 * Plain words for every error code the app can meet. Each message says what to do next.
 * The codes are the ApiError codes from api/client.ts, and the engine's ErrorCode values for
 * research, the saving of pages, or the listing of their requirements, that failed in the
 * background.
 */

/** What the user reads about a failure: what happened, then what to do. */
export type ErrorMessage = {
  title: string;
  action: string;
};

const MESSAGES: Record<string, ErrorMessage> = {
  request_rejected: {
    title: "This request isn't about KYC",
    action: "Edit the request so it describes a KYC process, then set it up again.",
  },
  invalid_fields: {
    title: "Some fields weren't accepted",
    action: "Fix the fields marked below, then set the pipeline up again.",
  },
  upstream_failed: {
    title: "The check didn't finish",
    action: "The AI didn't answer in time. Your request was fine, so try again.",
  },
  ai_unavailable: {
    title: "Research didn't finish",
    action: "The AI didn't give a usable answer. Your request was fine, so try again.",
  },
  search_unavailable: {
    title: "Research didn't finish",
    action: "The web search didn't answer. Your request was fine, so try again.",
  },
  interrupted: {
    title: "Research was cut short",
    action: "The engine restarted before research finished. Try again.",
  },
  engine_error: {
    title: "The engine hit a problem",
    action: "Try again. If it keeps failing, ask a developer to look at the engine's logs.",
  },
  network_error: {
    title: "Can't reach the engine",
    action: "Check that Casefile is running with `make dev`, then try again.",
  },
  // Researching a pipeline whose research still runs: one research at a time.
  conflict: {
    title: "Research is already running",
    action: "Wait for it to finish. This page shows the result as soon as it's ready.",
  },
  // Pipelines are the only thing the app opens by id so far.
  not_found: {
    title: "This pipeline doesn't exist",
    action: "The link may be old or mistyped. Go back to Pipelines and open one from the list.",
  },
};

// For a code this file doesn't know yet: still tells the user what to do.
const UNKNOWN_ERROR: ErrorMessage = {
  title: "Something went wrong",
  action: "Try again. If it keeps failing, ask a developer to look at the engine's logs.",
};

/** The message for an error code, or a general one for a code not listed here. */
export function errorMessageFor(code: string): ErrorMessage {
  return MESSAGES[code] ?? UNKNOWN_ERROR;
}

// Saving or confirming a review fails for its own reasons; other codes read as anywhere else.
const REVIEW_MESSAGES: Record<string, ErrorMessage> = {
  request_rejected: {
    title: "The sources weren't accepted",
    action: "Fix what the reason says, then try again.",
  },
  invalid_fields: {
    title: "The sources weren't accepted",
    action: "Check the description and each link, then save again.",
  },
  conflict: {
    title: "This pipeline changed",
    action: "It changed after you opened it, perhaps in another tab. Reload the page to see it.",
  },
};

/** What the admin reads when saving or confirming their review of the sources fails. */
export function reviewErrorMessage(code: string): ErrorMessage {
  return REVIEW_MESSAGES[code] ?? errorMessageFor(code);
}

// Saving the pages hands the sources back to the admin for these reasons. Confirming the sources
// again saves only the pages still missing, so each action ends there.
const SAVE_MESSAGES: Record<string, ErrorMessage> = {
  // Not an engine code: the app's name for a pipeline with a page step 4 couldn't save.
  pages_blocked: {
    title: "Some pages couldn't be saved",
    action:
      "Each one says why below. Remove it, or swap in a working link with Edit sources, then confirm the sources again.",
  },
  search_unavailable: {
    title: "The pages weren't saved",
    action: "The page reader didn't answer. Your sources are as you left them: confirm them again.",
  },
  interrupted: {
    title: "Saving the pages was cut short",
    action:
      "The engine restarted before it finished. Your sources are as you left them: confirm them again.",
  },
  engine_error: {
    title: "Saving the pages hit a problem",
    action:
      "Confirm the sources again. If it keeps failing, ask a developer to look at the engine's logs.",
  },
};

/** What the admin reads when saving the pages hands the sources back to them. */
export function saveErrorMessage(code: string): ErrorMessage {
  return SAVE_MESSAGES[code] ?? errorMessageFor(code);
}

// Listing the requirements hands the sources back for these reasons. The pages stay saved, so
// confirming the sources again only lists the requirements again.
const EXTRACT_MESSAGES: Record<string, ErrorMessage> = {
  ai_unavailable: {
    title: "The requirements weren't listed",
    action:
      "The AI didn't give a usable answer. Your pages are saved: confirm the sources again to try once more.",
  },
  interrupted: {
    title: "Listing the requirements was cut short",
    action:
      "The engine restarted before it finished. Your pages are saved: confirm the sources again.",
  },
  engine_error: {
    title: "Listing the requirements hit a problem",
    action:
      "Confirm the sources again. If it keeps failing, ask a developer to look at the engine's logs.",
  },
};

/** What the admin reads when listing the requirements hands the sources back to them. */
export function extractErrorMessage(code: string): ErrorMessage {
  return EXTRACT_MESSAGES[code] ?? errorMessageFor(code);
}
