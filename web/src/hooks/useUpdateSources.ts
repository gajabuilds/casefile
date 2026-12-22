import { useMutation, useQueryClient } from "@tanstack/react-query";

import {
  type FetchPipelineResponse,
  pipelineKeys,
  updateSources,
  type UpdateSourcesRequest,
  type UpdateSourcesResponse,
} from "@/api/builder";
import type { ApiError, ApiResponse } from "@/api/client";

/** Which pipeline's sources to save, and the admin's edits. */
export type UpdateSourcesVariables = {
  pipelineId: string;
  request: UpdateSourcesRequest;
};

/**
 * Save the admin's edits to a pipeline's sources. The engine answers with the research as saved,
 * so the pipeline's page shows it at once, without asking again.
 */
export function useUpdateSources() {
  const queryClient = useQueryClient();

  return useMutation<ApiResponse<UpdateSourcesResponse>, ApiError, UpdateSourcesVariables>({
    mutationFn: ({ pipelineId, request }) => updateSources(pipelineId, request),
    onSuccess: (response, { pipelineId }) => {
      queryClient.setQueryData<FetchPipelineResponse>(pipelineKeys.detail(pipelineId), (pipeline) =>
        withResearch(pipeline, response.data),
      );
    },
  });
}

/** The pipeline on screen, with the research the engine saved in place of its old research. */
function withResearch(
  pipeline: FetchPipelineResponse | undefined,
  research: UpdateSourcesResponse,
): FetchPipelineResponse | undefined {
  if (pipeline === undefined) {
    return undefined;
  }

  return { ...pipeline, research };
}
