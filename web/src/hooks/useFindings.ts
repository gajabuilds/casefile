import { keepPreviousData, skipToken, useQuery } from "@tanstack/react-query";

import {
  caseKeys,
  type FetchCaseResponse,
  listFindings,
  type ListFindingsResponse,
} from "@/api/checker";
import type { ApiError } from "@/api/client";

/**
 * Everything the rules found on a case, and the decision on it. Both change only when the case's
 * status does, so they are read again then. The status is undefined until the case is loaded.
 */
export function useFindings(caseId: string, status: FetchCaseResponse["status"] | undefined) {
  return useQuery<ListFindingsResponse, ApiError>({
    queryKey: [...caseKeys.findings(caseId), status],
    queryFn: status === undefined ? skipToken : () => listFindings(caseId),
    placeholderData: keepPreviousData,
  });
}
