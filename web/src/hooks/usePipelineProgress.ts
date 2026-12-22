import type { FetchPipelineResponse } from "@/api/builder";
import type { ApiError } from "@/api/client";
import { usePipeline } from "@/hooks/usePipeline";
import type { SetupFailure, SetupPhase } from "@/lib/setupSteps";

/** What the app knows about an opened pipeline: its last answer, and the last read's failure. */
export type PipelineState = {
  pipeline: FetchPipelineResponse | undefined;
  pipelineError: ApiError | null;
};

/**
 * An opened pipeline and how far its setup got, followed until its research ends. A saved
 * pipeline has passed step 1, so `phase` starts at research.
 */
export function usePipelineProgress(pipelineId: string) {
  const query = usePipeline(pipelineId);
  const state: PipelineState = { pipeline: query.data, pipelineError: query.error };

  function retry() {
    void query.refetch();
  }

  return {
    pipeline: query.data,
    phase: pipelinePhaseOf(state),
    failure: pipelineFailureOf(state),
    isLoading: query.isPending,
    error: query.error,
    retry,
  };
}

/** How far the setup got: researching until the pipeline's status says otherwise. */
export function pipelinePhaseOf(state: PipelineState): SetupPhase {
  const { pipeline, pipelineError } = state;

  if (pipeline?.status === "sources_ready") {
    return "done";
  }

  if (pipeline?.status === "sources_confirmed") {
    return "confirmed";
  }

  const hasResearchFailed = pipeline?.status === "failed" || pipelineError !== null;
  return hasResearchFailed ? "research_failed" : "researching";
}

/** Why the setup stopped, in a code the messages know; null while nothing has gone wrong. */
export function pipelineFailureOf(state: PipelineState): SetupFailure | null {
  const { pipeline, pipelineError } = state;

  if (pipeline?.status === "failed") {
    return { code: pipeline.errorCode ?? "engine_error", reason: null };
  }

  if (pipelineError !== null) {
    return { code: pipelineError.code, reason: null };
  }

  return null;
}
