import { useMutation, useQueryClient } from "@tanstack/react-query";

import { pipelineKeys } from "@/api/builder";
import type { ApiError, ApiResponse } from "@/api/client";
import { startDrafting, type StartDraftingResponse } from "@/api/rules";
import type { RuleDrafting } from "@/lib/setupSteps";

/**
 * Draft one pipeline's rules. The engine's answer is the pipeline drafting, so its page and the
 * list show the new status at once, and the page follows it until the rules are drafted.
 */
export function useStartDrafting(pipelineId: string): RuleDrafting {
  const queryClient = useQueryClient();
  const drafting = useMutation<ApiResponse<StartDraftingResponse>, ApiError>({
    mutationFn: () => startDrafting(pipelineId),
    onSuccess: async (response) => {
      queryClient.setQueryData(pipelineKeys.detail(pipelineId), response.data);
      await queryClient.invalidateQueries({ queryKey: pipelineKeys.list });
    },
  });
  const error = drafting.error;

  function start() {
    drafting.mutate();
  }

  return {
    isStarting: drafting.isPending,
    startFailure: error === null ? null : { code: error.code, reason: error.reason },
    start,
  };
}
