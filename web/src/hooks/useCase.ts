import { useQuery } from "@tanstack/react-query";

import { caseKeys, fetchCase, type FetchCaseResponse } from "@/api/checker";
import type { ApiError } from "@/api/client";
import { POLL_INTERVAL_MS } from "@/hooks/usePipeline";

/** One customer's case and uploads, asked for again every two seconds while one is checked. */
export function useCase(caseId: string) {
  return useQuery<FetchCaseResponse, ApiError>({
    queryKey: caseKeys.detail(caseId),
    queryFn: () => fetchCase(caseId),
    refetchInterval: (query) => casePollInterval(query.state.data),
  });
}

/** Keep asking while the engine looks at an upload, which takes it a few seconds. */
export function casePollInterval(customerCase: FetchCaseResponse | undefined): number | false {
  const documents = customerCase?.documents ?? [];
  const isChecking = documents.some((document) => document.status === "checking");

  return isChecking ? POLL_INTERVAL_MS : false;
}
