import { skipToken, useQuery } from "@tanstack/react-query";

import { caseKeys, fetchCase, type FetchCaseResponse } from "@/api/checker";
import type { ApiError } from "@/api/client";

/** One customer's case, or nothing to read while the address names none. */
export function useCase(caseId: string | null) {
  return useQuery<FetchCaseResponse, ApiError>({
    queryKey: caseKeys.detail(caseId ?? ""),
    queryFn: caseId === null ? skipToken : () => fetchCase(caseId),
  });
}
