/** Calls to the checker's routes, one function per engine route handler. */

import { type ApiResponse, requestJson } from "@/api/client";
import type { components } from "@/api/schema";

/** The pipeline the customer goes through, and which of its kinds of customer they are. */
export type StartCaseRequest = components["schemas"]["StartCaseRequest"];

/** The new case, collecting the customer's documents. */
export type StartCaseResponse = components["schemas"]["StartCaseResponse"];

/** One customer's case: who they are, their pipeline, where they stand, and their uploads. */
export type FetchCaseResponse = components["schemas"]["FetchCaseResponse"];

/** One file the customer uploaded: which document it is, and what they called the file. */
export type CaseDocument = components["schemas"]["CaseDocument"];

/** One fact read from a document, with its page and exact words. */
export type CaseFact = components["schemas"]["CaseFact"];

/** One thing the customer has to fix, with the documents it is about. */
export type CaseFinding = components["schemas"]["CaseFinding"];

/** The upload as the engine saved it. */
export type UploadDocumentResponse = components["schemas"]["UploadDocumentResponse"];

/** The case with its documents being read, then checked. */
export type StartChecksResponse = components["schemas"]["StartChecksResponse"];

/** Every customer's case, newest first, for the admin. */
export type ListCasesResponse = components["schemas"]["ListCasesResponse"];

/** One case in the admin's list. */
export type CaseItem = components["schemas"]["CaseItem"];

/** Everything the rules found on a case, and what the admin decided on it. */
export type ListFindingsResponse = components["schemas"]["ListFindingsResponse"];

/** What one rule found, passed or not, with its evidence. */
export type FindingItem = components["schemas"]["FindingItem"];

/** The admin's saved decision, with the reason only they see. */
export type CaseDecision = components["schemas"]["CaseDecision"];

/** The admin's answer to a case: approved or rejected, and why. */
export type DecideCaseRequest = components["schemas"]["DecideCaseRequest"];

/** The new decision. */
export type DecideCaseResponse = components["schemas"]["DecideCaseResponse"];

export const caseKeys = {
  all: ["cases"] as const,
  list: ["cases", "list"] as const,
  detail: (caseId: string) => ["cases", caseId] as const,
  findings: (caseId: string) => ["cases", caseId, "findings"] as const,
};

/** Start a customer's case on an approved pipeline. */
export async function startCase(
  request: StartCaseRequest,
): Promise<ApiResponse<StartCaseResponse>> {
  return requestJson<StartCaseResponse>("/api/v1/cases", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(request),
  });
}

/** Ask the engine where one case stands. */
export async function fetchCase(caseId: string): Promise<FetchCaseResponse> {
  const path = `/api/v1/cases/${encodeURIComponent(caseId)}`;
  const response = await requestJson<FetchCaseResponse>(path);
  return response.data;
}

/** Upload the file for one of a case's documents, named by its type, such as "iqama". */
export async function uploadDocument(
  caseId: string,
  type: string,
  file: File,
): Promise<ApiResponse<UploadDocumentResponse>> {
  const form = new FormData();
  form.append("type", type);
  form.append("file", file);

  // No Content-Type header: the browser sets the multipart one, with its boundary.
  const path = `/api/v1/cases/${encodeURIComponent(caseId)}/documents`;
  return requestJson<UploadDocumentResponse>(path, { method: "POST", body: form });
}

/** Submit a case's documents, once all are confirmed, so the engine checks them. */
export async function startChecks(caseId: string): Promise<ApiResponse<StartChecksResponse>> {
  const path = `/api/v1/cases/${encodeURIComponent(caseId)}/checks`;
  return requestJson<StartChecksResponse>(path, { method: "POST" });
}

/** List every case, for the admin. */
export async function listCases(): Promise<ListCasesResponse> {
  const response = await requestJson<ListCasesResponse>("/api/v1/cases");
  return response.data;
}

/** Everything the rules found on one case, for the admin. */
export async function listFindings(caseId: string): Promise<ListFindingsResponse> {
  const path = `/api/v1/cases/${encodeURIComponent(caseId)}/findings`;
  const response = await requestJson<ListFindingsResponse>(path);
  return response.data;
}

/** Approve or reject a case, for good, with a reason. */
export async function decideCase(
  caseId: string,
  request: DecideCaseRequest,
): Promise<ApiResponse<DecideCaseResponse>> {
  return requestJson<DecideCaseResponse>(`/api/v1/cases/${encodeURIComponent(caseId)}/decision`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(request),
  });
}
