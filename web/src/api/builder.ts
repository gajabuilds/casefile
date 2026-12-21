/**
 * Calls to the builder's routes, one function per engine route handler.
 *
 * There's no api/checker.ts yet: the engine has no checker routes to call. It comes with the
 * first one. GET /pipelines/{pipeline_id} has no function here either: it's a shell that always
 * answers "pending", so nothing in the app calls it.
 */

import { type ApiResponse, requestJson } from "@/api/client";
import type { components } from "@/api/schema";

/** What the admin asks for: one KYC process. */
export type SetupPipelineRequest = components["schemas"]["SetupPipelineRequest"];

/** The id of the pipeline the engine set up. */
export type SetupPipelineResponse = components["schemas"]["SetupPipelineResponse"];

/**
 * Ask the engine to set up a KYC pipeline. It checks the request is about KYC, then researches
 * official sources for it, and answers once both steps are over: usually within a minute.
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
