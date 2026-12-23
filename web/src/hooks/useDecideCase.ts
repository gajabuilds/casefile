import { useMutation, useQueryClient } from "@tanstack/react-query";

import {
  caseKeys,
  decideCase,
  type DecideCaseRequest,
  type DecideCaseResponse,
} from "@/api/checker";
import type { ApiError, ApiResponse } from "@/api/client";
import type { DecisionSender } from "@/lib/caseDecision";
import { resultsErrorMessage } from "@/lib/resultsErrorMessages";

/** Approve or reject one case. Saved or refused, its page and the list are read again. */
export function useDecideCase(caseId: string): DecisionSender {
  const queryClient = useQueryClient();
  const { mutate, isPending, error } = useMutation<
    ApiResponse<DecideCaseResponse>,
    ApiError,
    DecideCaseRequest
  >({
    mutationFn: (request) => decideCase(caseId, request),
    // Refused, the case may have been decided in another tab, so it is read again then too.
    onSettled: async () => {
      await queryClient.invalidateQueries({ queryKey: caseKeys.all });
    },
  });

  function send(request: DecideCaseRequest) {
    mutate(request);
  }

  return {
    isSending: isPending,
    failure: error === null ? null : resultsErrorMessage(error.code),
    send,
  };
}
