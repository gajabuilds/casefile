/**
 * Plain words for what a customer can run into. They don't know what a pipeline or the engine
 * is, so lib/errorMessages.ts, written for the admin, isn't used on their page.
 */

import type { ErrorMessage } from "@/lib/errorMessages";

/** What the customer reads when the address names no pipeline and no case. */
export const NO_LINK_MESSAGE: ErrorMessage = {
  title: "Open the link you were sent",
  action: "This page needs the full link. Copy it from the message you received.",
};

/** What the customer reads when the pipeline isn't approved, so nobody can start on it yet. */
export const NOT_OPEN_MESSAGE: ErrorMessage = {
  title: "This isn't open yet",
  action: "Try the link again later, or ask the company that sent it to you.",
};

const NO_CONNECTION = "We can't connect. Check your connection, then try again.";

const MESSAGES: Record<string, ErrorMessage> = {
  not_found: {
    title: "This link doesn't work",
    action: "It may be mistyped. Open the link you were sent again.",
  },
  conflict: NOT_OPEN_MESSAGE,
  request_rejected: {
    title: "We couldn't start with these answers",
    action: "Reload the page, then choose again.",
  },
  network_error: {
    title: "We can't connect",
    action: "Check your connection, then try again.",
  },
};

const UNKNOWN_ERROR: ErrorMessage = {
  title: "Something went wrong",
  action: "Try again in a minute. If it keeps failing, tell the company that sent you the link.",
};

/** What the customer reads when their case can't be started or opened. */
export function caseErrorMessage(code: string): ErrorMessage {
  return MESSAGES[code] ?? UNKNOWN_ERROR;
}

/**
 * What the customer reads under a document whose upload failed, in one line. The engine writes
 * its reasons for refusing a file for the customer, so they are shown as they are.
 */
export function uploadErrorMessage(code: string, reason: string | null): string {
  if (reason !== null) {
    return reason;
  }

  return code === "network_error"
    ? NO_CONNECTION
    : "The upload didn't work. Try again in a minute.";
}

/** What the customer reads under Submit documents when they couldn't be sent, in one line. */
export function submitErrorMessage(code: string): string {
  return code === "network_error" ? NO_CONNECTION : "That didn't work. Try again in a minute.";
}
