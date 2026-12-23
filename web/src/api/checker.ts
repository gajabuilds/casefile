/** Calls to the checker's routes, one function per engine route handler. */

import { type ApiResponse, requestJson } from "@/api/client";
import type { components } from "@/api/schema";

/** The pipeline the customer goes through, and which of its kinds of customer they are. */
export type StartCaseRequest = components["schemas"]["StartCaseRequest"];

/** The new case, collecting the customer's documents. */
export type StartCaseResponse = components["schemas"]["StartCaseResponse"];

/** One customer's case: who they are, the pipeline they go through, and where they stand. */
export type FetchCaseResponse = components["schemas"]["FetchCaseResponse"];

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
