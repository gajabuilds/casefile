/** The query client the app runs on: when calls are retried, and where failures are logged. */

import { MutationCache, QueryCache, QueryClient } from "@tanstack/react-query";

import { ApiError } from "@/api/client";
import { logger } from "@/lib/logger";

// A query gets one more try when the engine couldn't be reached at all. Any answer the engine
// gives, even an error, is final: asking again would get the same answer.
const MAX_QUERY_RETRIES = 1;

/** The app's query client. Mutations never retry on their own: the user decides. */
export function createQueryClient(): QueryClient {
  return new QueryClient({
    queryCache: new QueryCache({ onError: logFailure }),
    mutationCache: new MutationCache({ onError: logFailure }),
    defaultOptions: {
      queries: { retry: shouldRetryQuery },
      mutations: { retry: false },
    },
  });
}

/** Retry a query once if the engine couldn't be reached; never after it answered. */
export function shouldRetryQuery(failureCount: number, error: Error): boolean {
  const isNetworkError = error instanceof ApiError && error.code === "network_error";
  const hasRetriesLeft = failureCount < MAX_QUERY_RETRIES;

  return isNetworkError && hasRetriesLeft;
}

/** Log every failed call once, here, with the code and trace id that match the engine's logs. */
function logFailure(error: Error) {
  if (error instanceof ApiError) {
    logger.error("api_call_failed", { code: error.code, traceId: error.traceId });
    return;
  }

  logger.error("unexpected_failure", { name: error.name });
}
