import { waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import type { FetchPipelineResponse } from "@/api/builder";
import { pollIntervalFor, usePipeline } from "@/hooks/usePipeline";
import { PIPELINE_ID, SPECIMEN_RESEARCH } from "@/test/handlers";
import { renderHookWithProviders } from "@/test/render";

const RESEARCHING: FetchPipelineResponse = {
  pipelineId: PIPELINE_ID,
  status: "researching",
  errorCode: null,
  research: null,
};
const SOURCES_READY: FetchPipelineResponse = {
  ...RESEARCHING,
  status: "sources_ready",
  research: SPECIMEN_RESEARCH,
};
const FAILED: FetchPipelineResponse = {
  ...RESEARCHING,
  status: "failed",
  errorCode: "ai_unavailable",
};

describe("pollIntervalFor", () => {
  it("keeps asking every two seconds while research runs", () => {
    expect(pollIntervalFor(RESEARCHING)).toBe(2000);
  });

  it("keeps asking before the first answer comes", () => {
    expect(pollIntervalFor(undefined)).toBe(2000);
  });

  it("stops asking once the sources are ready or research failed", () => {
    expect(pollIntervalFor(SOURCES_READY)).toBe(false);
    expect(pollIntervalFor(FAILED)).toBe(false);
  });
});

describe("usePipeline", () => {
  it("fetches where the pipeline stands", async () => {
    const { result } = renderHookWithProviders(() => usePipeline(PIPELINE_ID));

    await waitFor(() => {
      expect(result.current.data).toEqual(SOURCES_READY);
    });
  });

  it("asks for nothing without a pipeline id", () => {
    const { result } = renderHookWithProviders(() => usePipeline(null));

    expect(result.current.fetchStatus).toBe("idle");
    expect(result.current.data).toBeUndefined();
  });
});
