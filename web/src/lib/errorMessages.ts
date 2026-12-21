/**
 * Plain words for every error code the app can meet. Each message says what to do next.
 * The codes are the ApiError codes from api/client.ts.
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
    title: "Research didn't finish",
    action: "The AI or the web search didn't answer. Your request was fine, so try again.",
  },
  engine_error: {
    title: "The engine hit a problem",
    action: "Try again. If it keeps failing, ask a developer to look at the engine's logs.",
  },
  network_error: {
    title: "Can't reach the engine",
    action: "Check that Casefile is running with `make dev`, then try again.",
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
