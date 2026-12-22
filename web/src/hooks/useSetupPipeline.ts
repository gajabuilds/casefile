import { type MutationStatus, useMutation } from "@tanstack/react-query";

import {
  setupPipeline,
  type SetupPipelineRequest,
  type SetupPipelineResponse,
} from "@/api/builder";
import type { ApiError, ApiResponse } from "@/api/client";
import { useElapsedSeconds } from "@/hooks/useElapsedSeconds";
import { isSetupRunning, type SetupFailure, type SetupPhase } from "@/lib/setupSteps";

/** What to do once step 1 accepts a request: it is saved, as the pipeline with this id. */
type OnAccepted = (pipelineId: string, traceId: string | null) => void;

/** What the app knows about step 1: where the call that sent the request stands. */
export type SetupState = {
  setupStatus: MutationStatus;
  setupError: ApiError | null;
};

/**
 * Step 1 of setting up a KYC pipeline: send the request, which the engine checks is about KYC.
 * Once it is accepted, the pipeline is saved and has its own page, which follows its research.
 */
export function useSetupPipeline(onAccepted: OnAccepted) {
  const mutation = useMutation<ApiResponse<SetupPipelineResponse>, ApiError, SetupPipelineRequest>({
    mutationFn: setupPipeline,
    onSuccess: (response) => {
      onAccepted(response.data.pipelineId, response.traceId);
    },
  });
  const state: SetupState = { setupStatus: mutation.status, setupError: mutation.error };
  const phase = setupPhaseOf(state);
  const elapsedSeconds = useElapsedSeconds(mutation.submittedAt, isSetupRunning(phase));

  return {
    ...mutation,
    phase,
    failure: setupFailureOf(state),
    elapsedSeconds,
  };
}

/** How far step 1 got. Once accepted, research has started in the background. */
export function setupPhaseOf(state: SetupState): SetupPhase {
  const { setupStatus, setupError } = state;

  if (setupStatus === "idle") {
    return "ready";
  }

  if (setupStatus === "pending") {
    return "checking";
  }

  if (setupStatus === "error") {
    return failedCallPhaseOf(setupError);
  }

  return "researching";
}

/** Why step 1 stopped, in a code the messages know; null while nothing has gone wrong. */
export function setupFailureOf(state: SetupState): SetupFailure | null {
  const { setupError } = state;

  if (setupError === null) {
    return null;
  }

  return { code: setupError.code, reason: setupError.reason };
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
