/** Plain words for a case as the admin sees it: where it stands, whose it is, what was found. */

import type { CaseItem, FindingItem } from "@/api/checker";
import { plural } from "@/lib/formatResearch";

type CaseStatus = CaseItem["status"];
type FindingStatus = FindingItem["status"];

const CASE_STATUS_LABELS: Record<CaseStatus, string> = {
  collecting: "Collecting documents",
  checking: "Checking",
  needs_fix: "Customer is fixing",
  in_review: "Needs your decision",
  approved: "Approved",
  rejected: "Rejected",
};

const FINDING_STATUS_LABELS: Record<FindingStatus, string> = {
  pass: "Passed",
  fix: "Customer can fix",
  fail: "Failed",
  review: "Can't tell",
};

/** Where a case stands, as the admin reads it. */
export function formatCaseStatus(status: CaseStatus): string {
  return CASE_STATUS_LABELS[status];
}

/** What one check found, in a word or two. */
export function formatFindingStatus(status: FindingStatus): string {
  return FINDING_STATUS_LABELS[status];
}

/** The kinds of customer this one is: "Foreign residents". Null when the pipeline has no kinds. */
export function formatCustomerGroups(groups: string[]): string | null {
  return groups.length === 0 ? null : groups.join(", ");
}

/** What the checks found, in one line: "16 passed, 2 need a look". */
export function summarizeFindings(findings: FindingItem[]): string {
  const passed = findings.filter((finding) => finding.status === "pass").length;
  const others = findings.length - passed;

  if (others === 0) {
    return `${plural(passed, "check")} passed, nothing needs a look`;
  }

  const verb = others === 1 ? "needs" : "need";
  return `${String(passed)} passed, ${String(others)} ${verb} a look`;
}
