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

/** Every pipeline, newest first, as a list with items. */
export type ListPipelinesResponse = components["schemas"]["ListPipelinesResponse"];

/** One pipeline in the list: what was asked for, and where it stands, without its research. */
export type PipelineItem = components["schemas"]["PipelineItem"];

/** A saved pipeline's request, sent to research it again: as saved, or edited. */
export type StartResearchRequest = components["schemas"]["StartResearchRequest"];

/** The pipeline, researching again under the same id. */
export type StartResearchResponse = components["schemas"]["StartResearchResponse"];

/** One pipeline: what the admin asked for, where it stands, and what its research found. */
export type FetchPipelineResponse = components["schemas"]["FetchPipelineResponse"];

/** What research found: the admin's intent, and the KYC areas it needs with official pages. */
export type Research = components["schemas"]["Research"];

/** One KYC area research picked, why the request needs it, and its official pages. */
export type ResearchArea = components["schemas"]["ResearchArea"];

/** One official page for an area: one research found, or one the admin added by its link. */
export type Source = components["schemas"]["Source"];

/** One thing an area's pages require, with the words of the saved page that say so. */
export type Requirement = components["schemas"]["Requirement"];

/**
 * Something step 5 found about an area's requirements, for the admin to settle: a gap, a conflict
 * between requirements, or one that isn't a check on the customer. It copies the ones it is about.
 */
export type ReviewNote = components["schemas"]["ReviewNote"];

/** The admin's edits: the description, and the areas they keep with each page's link. */
export type UpdateSourcesRequest = components["schemas"]["UpdateSourcesRequest"];

/** The research as saved with the admin's edits, still waiting for them to confirm it. */
export type UpdateSourcesResponse = components["schemas"]["UpdateSourcesResponse"];

/** The pipeline with its sources confirmed, saving a copy of each page in the background. */
export type ConfirmSourcesResponse = components["schemas"]["ConfirmSourcesResponse"];

/** The pipeline drafting its rules in the background, from its listed requirements. */
export type StartDraftingResponse = components["schemas"]["StartDraftingResponse"];

/** What step 6 drafted: the documents the rules read, the rules, and what no rule checks. */
export type RuleSet = components["schemas"]["RuleSet"];

/** One drafted check: which document and fact it reads, and the requirement it quotes. */
export type Rule = components["schemas"]["Rule"];

/** A requirement no rule checks, and why not. */
export type UncheckedRequirement = components["schemas"]["UncheckedRequirement"];

export const pipelineKeys = {
  all: ["pipelines"] as const,
  list: ["pipelines", "list"] as const,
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

/** Ask the engine for every pipeline, newest first. */
export async function listPipelines(): Promise<ListPipelinesResponse> {
  const response = await requestJson<ListPipelinesResponse>("/api/v1/pipelines");
  return response.data;
}

/** Ask the engine where one pipeline stands. */
export async function fetchPipeline(pipelineId: string): Promise<FetchPipelineResponse> {
  const path = `/api/v1/pipelines/${encodeURIComponent(pipelineId)}`;
  const response = await requestJson<FetchPipelineResponse>(path);
  return response.data;
}

/**
 * Ask the engine to research a saved pipeline again, under the same id. Words it already
 * accepted go straight to research; changed words are checked at step 1 first.
 */
export async function startResearch(
  pipelineId: string,
  request: StartResearchRequest,
): Promise<ApiResponse<StartResearchResponse>> {
  const path = `/api/v1/pipelines/${encodeURIComponent(pipelineId)}/research`;
  return requestJson<StartResearchResponse>(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(request),
  });
}

/**
 * Save the admin's edits to a pipeline's sources. Pages research found keep their own words on
 * the engine: only each page's link is sent.
 */
export async function updateSources(
  pipelineId: string,
  request: UpdateSourcesRequest,
): Promise<ApiResponse<UpdateSourcesResponse>> {
  const path = `/api/v1/pipelines/${encodeURIComponent(pipelineId)}/sources`;
  return requestJson<UpdateSourcesResponse>(path, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(request),
  });
}

/** Ask the engine to draft a pipeline's rules from its requirements, in the background. */
export async function startDrafting(
  pipelineId: string,
): Promise<ApiResponse<StartDraftingResponse>> {
  const path = `/api/v1/pipelines/${encodeURIComponent(pipelineId)}/rules`;
  return requestJson<StartDraftingResponse>(path, { method: "POST" });
}

/** Confirm a pipeline's sources as the admin reviewed them. Every area needs a page first. */
export async function confirmSources(
  pipelineId: string,
): Promise<ApiResponse<ConfirmSourcesResponse>> {
  const path = `/api/v1/pipelines/${encodeURIComponent(pipelineId)}/sources`;
  return requestJson<ConfirmSourcesResponse>(path, { method: "POST" });
}
