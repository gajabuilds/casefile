/**
 * Calls to the builder's routes, one function per engine route handler.
 *
 * There's no api/checker.ts yet: the engine has no checker routes to call. It comes with the
 * first one.
 */

import { type ApiResponse, requestJson } from "@/api/client";
import type { components } from "@/api/schema";

/** What the admin asks for: one KYC process. */
export type SetupPipelineRequest = components["schemas"]["SetupPipelineRequest"];

/** The pipeline the engine saved: its id, and its status, researching. */
export type SetupPipelineResponse = components["schemas"]["SetupPipelineResponse"];

/** Where a pipeline stands: still researching, its sources ready, or failed with a code. */
export type FetchPipelineResponse = components["schemas"]["FetchPipelineResponse"];

/** What research found: the admin's intent, and the KYC areas it needs with official pages. */
export type Research = components["schemas"]["Research"];

/** One KYC area research picked, why the request needs it, and its official pages. */
export type ResearchArea = components["schemas"]["ResearchArea"];

export const pipelineKeys = {
  all: ["pipelines"] as const,
  detail: (pipelineId: string) => ["pipelines", pipelineId] as const,
};

/**
 * Ask the engine to set up a KYC pipeline. It checks the request is about KYC within a few
 * seconds, then saves it and starts its research in the background.
 */
export async function setupPipeline(
  request: SetupPipelineRequest,
): Promise<ApiResponse<SetupPipelineResponse>> {
  return requestJson<SetupPipelineResponse>("/api/v1/pipelines", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(request),
  });
}

/** Ask the engine where one pipeline stands. */
export async function fetchPipeline(pipelineId: string): Promise<FetchPipelineResponse> {
  const path = `/api/v1/pipelines/${encodeURIComponent(pipelineId)}`;
  const response = await requestJson<FetchPipelineResponse>(path);
  return response.data;
}
