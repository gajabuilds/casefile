import { type MutationStatus, useMutation } from "@tanstack/react-query";

import {
  type FetchPipelineResponse,
  setupPipeline,
  type SetupPipelineRequest,
  type SetupPipelineResponse,
} from "@/api/builder";
import type { ApiError, ApiResponse } from "@/api/client";
import { usePipeline } from "@/hooks/usePipeline";
import type { SetupFailure, SetupPhase } from "@/lib/setupSteps";

/** What the app knows about a setup: the call that sent it, and the pipeline it made. */
export type SetupState = {
  setupStatus: MutationStatus;
  setupError: ApiError | null;
  pipeline: FetchPipelineResponse | undefined;
  pipelineError: ApiError | null;
};

/**
 * Set up a KYC pipeline. Step 1 answers the call; step 2 runs in the background, so the hook
 * follows the new pipeline until its research ends. `phase` says how far the setup got.
 */
export function useSetupPipeline() {
  const mutation = useMutation<ApiResponse<SetupPipelineResponse>, ApiError, SetupPipelineRequest>({
    mutationFn: setupPipeline,
  });
  const pipelineId = mutation.data?.data.pipelineId ?? null;
  const pipelineQuery = usePipeline(pipelineId);

  const state: SetupState = {
    setupStatus: mutation.status,
    setupError: mutation.error,
    pipeline: pipelineQuery.data,
    pipelineError: pipelineQuery.error,
  };

  return {
    ...mutation,
    pipelineId,
    research: pipelineQuery.data?.research ?? null,
    phase: setupPhaseOf(state),
    failure: setupFailureOf(state),
  };
}

/** How far a setup got: the call's answer first, then the pipeline's status once it exists. */
export function setupPhaseOf(state: SetupState): SetupPhase {
  const { setupStatus, setupError, pipeline, pipelineError } = state;

  if (setupStatus === "idle") {
    return "ready";
  }

  if (setupStatus === "pending") {
    return "checking";
  }

  if (setupStatus === "error") {
    return failedCallPhaseOf(setupError);
  }

  if (pipeline?.status === "sources_ready") {
    return "done";
  }

  const hasResearchFailed = pipeline?.status === "failed" || pipelineError !== null;
  return hasResearchFailed ? "research_failed" : "researching";
}

/** Why the setup stopped, in a code the messages know; null while nothing has gone wrong. */
export function setupFailureOf(state: SetupState): SetupFailure | null {
  const { setupError, pipeline, pipelineError } = state;

  if (setupError !== null) {
    return { code: setupError.code, reason: setupError.reason };
  }

  if (pipeline?.status === "failed") {
    return { code: pipeline.errorCode ?? "engine_error", reason: null };
  }

  if (pipelineError !== null) {
    return { code: pipelineError.code, reason: null };
  }

  return null;
}

/** Step 1 turns down a request with a reason, or fails when the AI doesn't answer in time. */
function failedCallPhaseOf(error: ApiError | null): SetupPhase {
  if (error?.code === "request_rejected") {
    return "rejected";
  }

  if (error?.code === "upstream_failed") {
    return "check_failed";
  }

  return "interrupted";
}
