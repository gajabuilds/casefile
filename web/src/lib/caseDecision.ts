/** The admin's decision on a case: what its reason must be, and how a component sends it. */

import type { DecideCaseRequest } from "@/api/checker";
import type { ErrorMessage } from "@/lib/errorMessages";

/** Sending the decision: whether it is on its way, why it failed, and how to send it. */
export type DecisionSender = {
  isSending: boolean;
  /** Why the decision wasn't saved. Null when it was, or none was sent. */
  failure: ErrorMessage | null;
  send: (request: DecideCaseRequest) => void;
};

/** What is wrong with a reason as typed, or undefined when it can be sent. */
export function reasonProblem(reason: string): string | undefined {
  return reason.trim() === "" ? "Write a short reason first." : undefined;
}
