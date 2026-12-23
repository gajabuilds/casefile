import { useQuery } from "@tanstack/react-query";

import { caseKeys, listCases, type ListCasesResponse } from "@/api/checker";
import type { ApiError } from "@/api/client";
import { POLL_INTERVAL_MS } from "@/hooks/usePipeline";

/** Every case, newest first, asked for again every two seconds while any of them is checked. */
export function useCases() {
  const query = useQuery<ListCasesResponse, ApiError>({
    queryKey: caseKeys.list,
    queryFn: listCases,
    refetchInterval: (state) => casesPollInterval(state.state.data),
  });

  function retry() {
    void query.refetch();
  }

  return { ...query, retry };
}

/** Keep asking while a submitted case is checked: it needs a decision a few seconds later. */
export function casesPollInterval(list: ListCasesResponse | undefined): number | false {
  const items = list?.items ?? [];
  const isAnyChecking = items.some((item) => item.status === "checking");

  return isAnyChecking ? POLL_INTERVAL_MS : false;
}
