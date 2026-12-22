import { useMutation, useQueryClient } from "@tanstack/react-query";

import { confirmSources, type ConfirmSourcesResponse, pipelineKeys } from "@/api/builder";
import type { ApiError, ApiResponse } from "@/api/client";

/**
 * Confirm a pipeline's sources. The engine's answer is the pipeline with them confirmed, so its
 * page and the list show the new status at once.
 */
export function useConfirmSources() {
  const queryClient = useQueryClient();

  return useMutation<ApiResponse<ConfirmSourcesResponse>, ApiError, string>({
    mutationFn: (pipelineId) => confirmSources(pipelineId),
    onSuccess: async (response, pipelineId) => {
      queryClient.setQueryData(pipelineKeys.detail(pipelineId), response.data);
      await queryClient.invalidateQueries({ queryKey: pipelineKeys.list });
    },
  });
}
