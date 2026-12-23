/** The engine's answers for the admin's Cases and Results pages in tests, from synthetic data. */

import { http, HttpResponse, type JsonBodyType } from "msw";

import type { CaseDecision, CaseItem, FindingItem } from "@/api/checker";
import { CASE_ID, SPECIMEN_CASE, TRACE_HEADERS, UPLOADED_IQAMA } from "@/test/caseHandlers";

const CASES_PATH = "/api/v1/cases";
const CASE_PATH = "/api/v1/cases/:caseId";
const FINDINGS_PATH = "/api/v1/cases/:caseId/findings";
const DECISION_PATH = "/api/v1/cases/:caseId/decision";

/** Two cases, newest first: one waits for the admin, the other for its customer. */
export const SPECIMEN_CASE_ITEMS: CaseItem[] = [
  {
    caseId: CASE_ID,
    country: "Saudi Arabia",
    product: "Investment account",
    customerGroups: ["Foreign residents"],
    status: "in_review",
    createdAt: "2026-12-22T09:30:00Z",
  },
  {
    caseId: "case_01JFSYNTHETICCOLLECTING00",
    country: "Singapore",
    product: "Digital wallet",
    customerGroups: [],
    status: "collecting",
    createdAt: "2026-12-21T09:30:00Z",
  },
];

/** The Iqama is still valid: a passed check, with the words that show it. */
export const PASSED_FINDING: FindingItem = {
  ruleId: "iqama_not_expired",
  status: "pass",
  message: "The iqama is valid until 30 Nov 2027.",
  evidence: [
    {
      document: "iqama",
      documentId: UPLOADED_IQAMA.documentId,
      page: 1,
      quote: "Expiry date 30 November 2027",
    },
  ],
};

/** The name differs between two documents, which the customer can't fix: the admin decides. */
export const FAILED_FINDING: FindingItem = {
  ruleId: "statement_name_matches_iqama",
  status: "fail",
  message: "The full name differs between the bank statement and the iqama.",
  evidence: [
    { document: "bank_statement", documentId: "doc_2", page: 1, quote: "Omar K. Specimen" },
    {
      document: "iqama",
      documentId: UPLOADED_IQAMA.documentId,
      page: 2,
      quote: "Omar Khalid Specimen",
    },
  ],
};

/** The admin's approval of the test case. */
export const SPECIMEN_DECISION: CaseDecision = {
  decisionId: "dec_01JFSYNTHETICSPECIMEN0000",
  outcome: "approved",
  reason: "Same person: the statement shortens the middle name.",
  decidedAt: "2026-12-23T10:00:00Z",
};

/** The list route answers with this status and body. */
export function casesAnswer(status: number, body: JsonBodyType) {
  return http.get(CASES_PATH, () => {
    return HttpResponse.json(body, { status, headers: TRACE_HEADERS });
  });
}

/** The findings route answers with this status and body. */
export function findingsAnswer(status: number, body: JsonBodyType) {
  return http.get(FINDINGS_PATH, () => {
    return HttpResponse.json(body, { status, headers: TRACE_HEADERS });
  });
}

/** The decision route answers with this status and body. */
export function decisionAnswers(status: number, body: JsonBodyType) {
  return http.post(DECISION_PATH, () => {
    return HttpResponse.json(body, { status, headers: TRACE_HEADERS });
  });
}

/**
 * The test case, checked, waits for the admin. Once they approve it, it is approved, with the
 * decision saved. Each decision's body goes to `onRequest`.
 */
export function caseInReview(onRequest: (body: unknown) => void = () => undefined) {
  let isDecided = false;

  return [
    http.get(CASE_PATH, () => {
      const status = isDecided ? "approved" : "in_review";
      return HttpResponse.json({ ...SPECIMEN_CASE, status }, { headers: TRACE_HEADERS });
    }),
    http.get(FINDINGS_PATH, () => {
      const items = [PASSED_FINDING, FAILED_FINDING];
      const decision = isDecided ? SPECIMEN_DECISION : null;
      return HttpResponse.json({ items, decision }, { headers: TRACE_HEADERS });
    }),
    http.post(DECISION_PATH, async ({ request }) => {
      onRequest(await request.json());
      isDecided = true;
      return HttpResponse.json(SPECIMEN_DECISION, { status: 201, headers: TRACE_HEADERS });
    }),
  ];
}
