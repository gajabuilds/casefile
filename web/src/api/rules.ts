/** Calls to the builder's rules and approval routes, one function per engine route handler. */

import { type ApiResponse, requestJson } from "@/api/client";
import type { components } from "@/api/schema";

/** The pipeline drafting its rules in the background, from its listed requirements. */
export type StartDraftingResponse = components["schemas"]["StartDraftingResponse"];

/** The admin's edits: the rules they keep, with their numbers, and who uploads each document. */
export type UpdateRulesRequest = components["schemas"]["UpdateRulesRequest"];

/** The rules as saved with the admin's edits, still waiting for them to approve. */
export type UpdateRulesResponse = components["schemas"]["UpdateRulesResponse"];

/** The approved pipeline: its rules can't change any more. */
export type ApprovePipelineResponse = components["schemas"]["ApprovePipelineResponse"];

/** Ask the engine to draft a pipeline's rules from its requirements, in the background. */
export async function startDrafting(
  pipelineId: string,
): Promise<ApiResponse<StartDraftingResponse>> {
  return requestJson<StartDraftingResponse>(rulesPath(pipelineId), { method: "POST" });
}

/**
 * Save the admin's edits to a pipeline's drafted rules. Each rule keeps its own check and quote
 * on the engine: only its id and its number are sent.
 */
export async function updateRules(
  pipelineId: string,
  request: UpdateRulesRequest,
): Promise<ApiResponse<UpdateRulesResponse>> {
  return requestJson<UpdateRulesResponse>(rulesPath(pipelineId), {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(request),
  });
}

/** Approve a pipeline's rules as they stand. From then on, nothing about it can change. */
export async function approvePipeline(
  pipelineId: string,
): Promise<ApiResponse<ApprovePipelineResponse>> {
  const path = `/api/v1/pipelines/${encodeURIComponent(pipelineId)}/approval`;
  return requestJson<ApprovePipelineResponse>(path, { method: "POST" });
}

function rulesPath(pipelineId: string): string {
  return `/api/v1/pipelines/${encodeURIComponent(pipelineId)}/rules`;
}
