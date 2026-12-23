import { skipToken, useQuery } from "@tanstack/react-query";

import { fetchPipeline, type FetchPipelineResponse, pipelineKeys } from "@/api/builder";
import type { ApiError } from "@/api/client";

// Research takes a minute or two, saving the pages a few seconds, and drafting the rules under a
// minute. Asking every two seconds shows their end soon after it comes, without keeping the engine
// busy.
export const POLL_INTERVAL_MS = 2000;

/** One pipeline, asked for again every two seconds while the engine works on it. */
export function usePipeline(pipelineId: string | null) {
  return useQuery<FetchPipelineResponse, ApiError>({
    queryKey: pipelineKeys.detail(pipelineId ?? ""),
    queryFn: pipelineId === null ? skipToken : () => fetchPipeline(pipelineId),
    refetchInterval: (query) => pollIntervalFor(query.state.data, query.state.error),
  });
}

/**
 * Keep asking while the engine works on the pipeline: researching, reading its pages, or drafting
 * its rules. A pipeline that couldn't be read at all, such as one that doesn't exist, waits for
 * the admin's Retry.
 */
export function pollIntervalFor(
  pipeline: FetchPipelineResponse | undefined,
  error: ApiError | null,
): number | false {
  const isWaitingForFirstAnswer = pipeline === undefined && error === null;
  const isResearching = pipeline?.status === "researching";
  const isReadingPages = pipeline?.status === "saving_pages" || pipeline?.status === "extracting";
  const isDrafting = pipeline?.status === "drafting";
  const shouldPoll = isWaitingForFirstAnswer || isResearching || isReadingPages || isDrafting;

  return shouldPoll ? POLL_INTERVAL_MS : false;
}
