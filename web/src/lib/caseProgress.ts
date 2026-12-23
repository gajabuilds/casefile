/** Where a customer is on their case, which says what they can do next. */

import type { FetchCaseResponse } from "@/api/checker";
import type { GuideDocument } from "@/lib/customerGuide";

/**
 * uploading: some document isn't confirmed yet.
 * ready: every document is confirmed, and the customer can submit them.
 * reading: they submitted, and the engine reads the documents; wait.
 * done: every document is read, and there is nothing more for them to do.
 */
export type CaseStage = "uploading" | "ready" | "reading" | "done";

/** Submitting the documents: whether it is on its way, why it failed, and how to start it. */
export type Submission = {
  isSubmitting: boolean;
  /** What the customer reads when the documents couldn't be sent. Null when they could. */
  failure: string | null;
  submit: () => void;
};

/** Where the customer is, from their case and the documents they need. */
export function caseStage(customerCase: FetchCaseResponse, documents: GuideDocument[]): CaseStage {
  if (customerCase.status === "checking") {
    return "reading";
  }

  if (customerCase.status === "in_review") {
    return "done";
  }

  return countConfirmed(customerCase) === documents.length ? "ready" : "uploading";
}

/** How many files count so far: a wrong or blurry one still has to be replaced. */
export function countConfirmed(customerCase: FetchCaseResponse): number {
  return customerCase.documents.filter((file) => file.status === "confirmed").length;
}
