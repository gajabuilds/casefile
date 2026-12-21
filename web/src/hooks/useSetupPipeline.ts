import { type MutationStatus, useMutation } from "@tanstack/react-query";

import {
  setupPipeline,
  type SetupPipelineRequest,
  type SetupPipelineResponse,
} from "@/api/builder";
import type { ApiError, ApiResponse } from "@/api/client";
import type { SetupPhase } from "@/lib/setupSteps";

/**
 * Set up a KYC pipeline. The engine answers in one go once its two steps are over, so `phase`
 * says how far the setup got: running, done, or which step stopped it.
 */
export function useSetupPipeline() {
  const mutation = useMutation<ApiResponse<SetupPipelineResponse>, ApiError, SetupPipelineRequest>({
    mutationFn: setupPipeline,
  });
  const phase = setupPhaseOf(mutation.status, mutation.error);

  return { ...mutation, phase };
}

/** How far a setup got, from the call's status and, if it failed, the error's code. */
export function setupPhaseOf(status: MutationStatus, error: ApiError | null): SetupPhase {
  if (status === "idle") {
    return "ready";
  }

  if (status === "pending") {
    return "running";
  }

  if (status === "success") {
    return "done";
  }

  return failedPhaseOf(error);
}

/** Step 1 turns down a request with a reason; step 2 fails when the AI or the search does. */
function failedPhaseOf(error: ApiError | null): SetupPhase {
  if (error?.code === "request_rejected") {
    return "rejected";
  }

  if (error?.code === "upstream_failed") {
    return "research_failed";
  }

  return "interrupted";
}
