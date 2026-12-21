import { skipToken, useQuery } from "@tanstack/react-query";

import { fetchPipeline, type FetchPipelineResponse, pipelineKeys } from "@/api/builder";
import type { ApiError } from "@/api/client";

// Research takes a minute or two. Asking every two seconds shows its end soon after it comes,
// without keeping the engine busy.
const POLL_INTERVAL_MS = 2000;

/** One pipeline, asked for again every two seconds while it researches. Nothing without an id. */
export function usePipeline(pipelineId: string | null) {
  return useQuery<FetchPipelineResponse, ApiError>({
    queryKey: pipelineKeys.detail(pipelineId ?? ""),
    queryFn: pipelineId === null ? skipToken : () => fetchPipeline(pipelineId),
    refetchInterval: (query) => pollIntervalFor(query.state.data),
  });
}

/** Keep asking until the pipeline's status is final: its sources ready, or failed. */
export function pollIntervalFor(pipeline: FetchPipelineResponse | undefined): number | false {
  const isResearching = pipeline === undefined || pipeline.status === "researching";
  return isResearching ? POLL_INTERVAL_MS : false;
}
