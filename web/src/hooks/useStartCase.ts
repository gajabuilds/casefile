import { useMutation, useQueryClient } from "@tanstack/react-query";

import { caseKeys, startCase, type StartCaseRequest, type StartCaseResponse } from "@/api/checker";
import type { ApiError, ApiResponse } from "@/api/client";

/** Start a customer's case, then hand its id over. Its page shows at once, without a new read. */
export function useStartCase(onStarted: (caseId: string) => void) {
  const queryClient = useQueryClient();

  return useMutation<ApiResponse<StartCaseResponse>, ApiError, StartCaseRequest>({
    mutationFn: startCase,
    onSuccess: (response) => {
      const started = response.data;
      queryClient.setQueryData(caseKeys.detail(started.caseId), started);
      onStarted(started.caseId);
    },
  });
}
