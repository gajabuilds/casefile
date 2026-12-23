import { useQuery } from "@tanstack/react-query";

import { caseKeys, fetchCase, type FetchCaseResponse } from "@/api/checker";
import type { ApiError } from "@/api/client";

/** One customer's case, with the documents they uploaded so far. */
export function useCase(caseId: string) {
  return useQuery<FetchCaseResponse, ApiError>({
    queryKey: caseKeys.detail(caseId),
    queryFn: () => fetchCase(caseId),
  });
}
