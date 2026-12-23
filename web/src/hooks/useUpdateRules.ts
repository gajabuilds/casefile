import { useMutation, useQueryClient } from "@tanstack/react-query";

import { type FetchPipelineResponse, pipelineKeys } from "@/api/builder";
import type { ApiError, ApiResponse } from "@/api/client";
import { updateRules, type UpdateRulesRequest, type UpdateRulesResponse } from "@/api/rules";

/**
 * Save the admin's edits to a pipeline's rules. The engine answers with the rules as saved, so
 * the pipeline's page shows them at once, without asking again.
 */
export function useUpdateRules(pipelineId: string) {
  const queryClient = useQueryClient();

  return useMutation<ApiResponse<UpdateRulesResponse>, ApiError, UpdateRulesRequest>({
    mutationFn: (request) => updateRules(pipelineId, request),
    onSuccess: (response) => {
      queryClient.setQueryData<FetchPipelineResponse>(
        pipelineKeys.detail(pipelineId),
        (pipeline) =>
          pipeline === undefined ? undefined : { ...pipeline, ruleSet: response.data },
      );
    },
  });
}
