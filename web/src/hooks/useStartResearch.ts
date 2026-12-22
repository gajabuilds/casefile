import { useMutation, useQueryClient } from "@tanstack/react-query";

import {
  pipelineKeys,
  startResearch,
  type StartResearchRequest,
  type StartResearchResponse,
} from "@/api/builder";
import type { ApiError, ApiResponse } from "@/api/client";

/** Which pipeline to research again, and with which request. */
export type StartResearchVariables = {
  pipelineId: string;
  request: StartResearchRequest;
};

/**
 * Research a saved pipeline again, under the same id. Once the engine accepts, the pipeline and
 * the list are read again, so the page follows the new research.
 */
export function useStartResearch() {
  const queryClient = useQueryClient();

  return useMutation<ApiResponse<StartResearchResponse>, ApiError, StartResearchVariables>({
    mutationFn: ({ pipelineId, request }) => startResearch(pipelineId, request),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: pipelineKeys.all });
    },
  });
}
