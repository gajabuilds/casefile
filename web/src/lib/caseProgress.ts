/** Where a customer is on their case, which says what they can do next. */

import type { FetchCaseResponse } from "@/api/checker";
import type { GuideDocument } from "@/lib/customerGuide";

/**
 * uploading: some document isn't confirmed yet.
 * ready: every document is confirmed, with nothing left to fix, and the customer can submit them.
 * checking: they submitted, and the engine reads and checks the documents; wait.
 * fixing: the checks found something to fix, and some document isn't replaced and confirmed yet.
 * done: a person reviews the case, and there is nothing more for the customer to do.
 * approved, rejected: that person decided, for good.
 */
export type CaseStage =
  "uploading" | "ready" | "checking" | "fixing" | "done" | "approved" | "rejected";

/** Submitting the documents: whether it is on its way, why it failed, and how to start it. */
export type Submission = {
  isSubmitting: boolean;
  /** What the customer reads when the documents couldn't be sent. Null when they could. */
  failure: string | null;
  submit: () => void;
};

/** Where the customer is, from their case and the documents they need. */
export function caseStage(customerCase: FetchCaseResponse, documents: GuideDocument[]): CaseStage {
  const isEveryOneConfirmed = countConfirmed(customerCase) === documents.length;

  switch (customerCase.status) {
    case "checking":
    case "approved":
    case "rejected":
      return customerCase.status;
    case "in_review":
      return "done";
    case "collecting":
      return isEveryOneConfirmed ? "ready" : "uploading";
    case "needs_fix":
      return isEveryOneConfirmed ? "ready" : "fixing";
  }
}

/** How many files count so far: a blurry one, or one with something to fix, must be replaced. */
export function countConfirmed(customerCase: FetchCaseResponse): number {
  const counted = customerCase.documents.filter((file) => {
    return file.status === "confirmed" && problemsOf(customerCase, file.type).length === 0;
  });
  return counted.length;
}

/** What the checks found to fix on one document, by its type: each problem once. */
export function problemsOf(customerCase: FetchCaseResponse, type: string): string[] {
  const findings = customerCase.findings.filter((finding) => {
    return finding.evidence.some((evidence) => evidence.document === type);
  });
  // Two rules can ask for the same thing, such as an address: the customer reads it once.
  return [...new Set(findings.map((finding) => finding.message))];
}
