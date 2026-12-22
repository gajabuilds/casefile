import { useQuery } from "@tanstack/react-query";

import { listPipelines, type ListPipelinesResponse, pipelineKeys } from "@/api/builder";
import type { ApiError } from "@/api/client";
import { POLL_INTERVAL_MS } from "@/hooks/usePipeline";

/** Every pipeline, newest first, asked for again every two seconds while any of them researches. */
export function usePipelines() {
  const query = useQuery<ListPipelinesResponse, ApiError>({
    queryKey: pipelineKeys.list,
    queryFn: listPipelines,
    refetchInterval: (state) => listPollIntervalFor(state.state.data),
  });

  function retry() {
    void query.refetch();
  }

  return { ...query, retry };
}

/** Keep asking while a pipeline in the list researches, so its status changes without a refresh. */
export function listPollIntervalFor(list: ListPipelinesResponse | undefined): number | false {
  const items = list?.items ?? [];
  const isAnyResearching = items.some((item) => item.status === "researching");

  return isAnyResearching ? POLL_INTERVAL_MS : false;
}
