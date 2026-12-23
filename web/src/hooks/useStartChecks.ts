import { useMutation, useQueryClient } from "@tanstack/react-query";

import { caseKeys, startChecks, type StartChecksResponse } from "@/api/checker";
import type { ApiError, ApiResponse } from "@/api/client";
import { submitErrorMessage } from "@/lib/caseErrorMessages";
import type { Submission } from "@/lib/caseProgress";

/**
 * Submit a case's documents. The engine's answer is the case being checked, so the page shows it
 * at once, and useCase follows it until every document is read.
 */
export function useStartChecks(caseId: string): Submission {
  const queryClient = useQueryClient();
  const { mutate, isPending, error } = useMutation<ApiResponse<StartChecksResponse>, ApiError>({
    mutationFn: () => startChecks(caseId),
    onSuccess: (response) => {
      queryClient.setQueryData(caseKeys.detail(caseId), response.data);
    },
    // Refused, the case may have moved on in another tab, so the page reads it again.
    onError: async () => {
      await queryClient.invalidateQueries({ queryKey: caseKeys.detail(caseId) });
    },
  });

  function submit() {
    mutate();
  }

  return {
    isSubmitting: isPending,
    failure: error === null ? null : submitErrorMessage(error.code),
    submit,
  };
}
