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

export const caseKeys = {
  detail: (caseId: string) => ["cases", caseId] as const,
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
