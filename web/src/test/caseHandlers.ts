/** The engine's answers about cases for tests, built from synthetic data, and swaps for them. */

import { delay, http, HttpResponse, type JsonBodyType } from "msw";

import type { FetchPipelineResponse, RuleSet } from "@/api/builder";
import type { CaseDocument, FetchCaseResponse } from "@/api/checker";
import {
  APPROVED_PIPELINE,
  PIPELINE_ID,
  pipelineAnswers,
  SPECIMEN_RULE,
  SPECIMEN_RULE_SET,
  TRACE_ID,
} from "@/test/handlers";

export const CASE_ID = "case_01JFSYNTHETICSPECIMEN0000";

const CASES_PATH = "/api/v1/cases";
const CASE_PATH = "/api/v1/cases/:caseId";
const DOCUMENTS_PATH = "/api/v1/cases/:caseId/documents";
const TRACE_HEADERS = { "X-Trace-Id": TRACE_ID };

/** The test case: a foreign resident on the test pipeline, collecting their documents. */
export const SPECIMEN_CASE: FetchCaseResponse = {
  caseId: CASE_ID,
  pipelineId: PIPELINE_ID,
  customerGroups: ["Foreign residents"],
  status: "collecting",
  createdAt: "2026-12-22T09:30:00Z",
  documents: [],
};

/** The test customer's Iqama, uploaded as a two-page PDF and confirmed. */
export const UPLOADED_IQAMA: CaseDocument = {
  documentId: "doc_01JFSYNTHETICSPECIMEN0000",
  type: "iqama",
  fileName: "iqama.pdf",
  contentType: "application/pdf",
  sizeBytes: 48_000,
  pageCount: 2,
  uploadedAt: "2026-12-23T09:30:00Z",
  status: "confirmed",
  looksLike: null,
};

/** The same upload while the engine still looks at it, as uploading answers. */
export const CHECKING_IQAMA: CaseDocument = { ...UPLOADED_IQAMA, status: "checking" };

/** A bank statement for every customer, a national ID for citizens, an Iqama for residents. */
export const GROUPED_RULE_SET: RuleSet = {
  ...SPECIMEN_RULE_SET,
  documents: [
    ...SPECIMEN_RULE_SET.documents,
    {
      name: "national_id",
      description: "Your national ID card.",
      onlyFor: "Saudi citizens",
      facts: [{ name: "full_name", kind: "text" }],
    },
    {
      name: "iqama",
      description: "Your residence permit.",
      onlyFor: "Foreign residents",
      facts: [{ name: "expiry_date", kind: "date" }],
    },
  ],
  rules: [
    SPECIMEN_RULE,
    {
      ...SPECIMEN_RULE,
      ruleId: "statement_name_matches_id",
      operator: "matches_across",
      fact: "full_name",
      compareDocument: "national_id",
      compareFact: "full_name",
      maxAgeDays: null,
    },
  ],
};

/** The test pipeline, approved, asking some documents only of some customers. */
export const GROUPED_PIPELINE: FetchPipelineResponse = {
  ...APPROVED_PIPELINE,
  ruleSet: GROUPED_RULE_SET,
};

/** What the engine answers by default: every case started or read is the test case. */
export const caseHandlers = [
  http.post(CASES_PATH, () => {
    return HttpResponse.json(SPECIMEN_CASE, { status: 201, headers: TRACE_HEADERS });
  }),
  http.get(CASE_PATH, () => {
    return HttpResponse.json(SPECIMEN_CASE, { headers: TRACE_HEADERS });
  }),
  http.post(DOCUMENTS_PATH, () => {
    return HttpResponse.json(CHECKING_IQAMA, { status: 202, headers: TRACE_HEADERS });
  }),
];

/** The pipeline route answers with a pipeline customers can start on, asking who they are. */
export function pipelineOpenToCustomers() {
  return pipelineAnswers(200, GROUPED_PIPELINE);
}

/** Starting a case hands its body to onRequest, then works as usual. */
export function startCaseRecords(onRequest: (body: unknown) => void) {
  return http.post(CASES_PATH, async ({ request }) => {
    onRequest(await request.json());
    return HttpResponse.json(SPECIMEN_CASE, { status: 201, headers: TRACE_HEADERS });
  });
}

/** Starting a case answers with this status and body. */
export function startCaseAnswers(status: number, body: JsonBodyType) {
  return http.post(CASES_PATH, () => {
    return HttpResponse.json(body, { status, headers: TRACE_HEADERS });
  });
}

/** Starting a case never answers, so the page stays on "Starting…". */
export function startCaseNeverAnswers() {
  return http.post(CASES_PATH, async () => {
    await delay("infinite");
    return HttpResponse.json(SPECIMEN_CASE);
  });
}

/** The case route answers with this status and body. */
export function caseAnswers(status: number, body: JsonBodyType) {
  return http.get(CASE_PATH, () => {
    return HttpResponse.json(body, { status, headers: TRACE_HEADERS });
  });
}

/** The case route answers with the test case and these uploads. */
export function caseWithUploads(...documents: CaseDocument[]) {
  return caseAnswers(200, { ...SPECIMEN_CASE, documents });
}

/** Uploading hands its form to onRequest, a file as its name, then works as usual. */
export function uploadRecords(onRequest: (form: Record<string, string>) => void) {
  return http.post(DOCUMENTS_PATH, async ({ request }) => {
    const fields = new URLSearchParams(await request.text());
    onRequest(Object.fromEntries(fields));
    return HttpResponse.json(CHECKING_IQAMA, { status: 202, headers: TRACE_HEADERS });
  });
}

/** Uploading answers with this status and body. */
export function uploadAnswers(status: number, body: JsonBodyType) {
  return http.post(DOCUMENTS_PATH, () => {
    return HttpResponse.json(body, { status, headers: TRACE_HEADERS });
  });
}

/** Uploading never answers, so the row stays on "Uploading…". */
export function uploadNeverAnswers() {
  return http.post(DOCUMENTS_PATH, async () => {
    await delay("infinite");
    return HttpResponse.json(CHECKING_IQAMA);
  });
}
