import type { FetchPipelineResponse } from "@/api/builder";
import type { ApiError } from "@/api/client";
import { usePipeline } from "@/hooks/usePipeline";
import type { SetupFailure, SetupPhase } from "@/lib/setupSteps";
import { hasBlockedPage, isEveryPageSaved } from "@/lib/sourceReview";

/** What the app knows about an opened pipeline: its last answer, and the last read's failure. */
export type PipelineState = {
  pipeline: FetchPipelineResponse | undefined;
  pipelineError: ApiError | null;
};

/**
 * An opened pipeline and how far its setup got, followed until its research, the reading of its
 * pages, or the drafting of its rules, ends. A saved pipeline has passed step 1, so `phase` starts at research.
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
    return reviewPhaseOf(pipeline);
  }

  if (pipeline?.status === "saving_pages") {
    return "saving";
  }

  if (pipeline?.status === "extracting") {
    return "extracting";
  }

  if (pipeline?.status === "requirements_ready") {
    return pipeline.errorCode === null ? "extracted" : "draft_failed";
  }

  if (pipeline?.status === "drafting") {
    return "drafting";
  }

  if (pipeline?.status === "draft") {
    return "drafted";
  }

  if (pipeline?.status === "approved") {
    return "approved";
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

  if (pipeline?.status === "sources_ready") {
    return saveFailureOf(pipeline);
  }

  // Drafting hands the requirements back with why it stopped.
  const hasDraftingStopped =
    pipeline?.status === "requirements_ready" && pipeline.errorCode !== null;
  if (hasDraftingStopped) {
    return { code: pipeline.errorCode ?? "engine_error", reason: null };
  }

  if (pipelineError !== null) {
    return { code: pipelineError.code, reason: null };
  }

  return null;
}

/**
 * Sources waiting for the admin: for their first review, or handed back. With every page saved,
 * it was listing the requirements that stopped; otherwise it was saving the pages.
 */
function reviewPhaseOf(pipeline: FetchPipelineResponse): SetupPhase {
  const isFirstReview = saveFailureOf(pipeline) === null;
  if (isFirstReview) {
    return "done";
  }

  const areas = pipeline.research?.areas ?? [];
  return isEveryPageSaved(areas) ? "extract_failed" : "save_failed";
}

/**
 * Why reading the pages handed the sources back: the engine's code when the saving or the listing
 * stopped, or pages_blocked when a page couldn't be saved. Null when nothing went wrong.
 */
function saveFailureOf(pipeline: FetchPipelineResponse): SetupFailure | null {
  if (pipeline.errorCode !== null) {
    return { code: pipeline.errorCode, reason: null };
  }

  const areas = pipeline.research?.areas ?? [];
  if (hasBlockedPage(areas)) {
    return { code: "pages_blocked", reason: null };
  }

  return null;
}
