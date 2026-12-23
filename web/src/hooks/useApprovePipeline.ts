import { useMutation, useQueryClient } from "@tanstack/react-query";

import { pipelineKeys } from "@/api/builder";
import type { ApiError, ApiResponse } from "@/api/client";
import { approvePipeline, type ApprovePipelineResponse } from "@/api/rules";

/**
 * Approve a pipeline. The engine's answer is the pipeline approved, so its page and the list show
 * it at once.
 */
export function useApprovePipeline(pipelineId: string) {
  const queryClient = useQueryClient();

  return useMutation<ApiResponse<ApprovePipelineResponse>, ApiError>({
    mutationFn: () => approvePipeline(pipelineId),
    onSuccess: async (response) => {
      queryClient.setQueryData(pipelineKeys.detail(pipelineId), response.data);
      await queryClient.invalidateQueries({ queryKey: pipelineKeys.list });
    },
  });
}
