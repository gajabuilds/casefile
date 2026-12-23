import { waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import type { FetchPipelineResponse } from "@/api/builder";
import { ApiError } from "@/api/client";
import { pollIntervalFor, usePipeline } from "@/hooks/usePipeline";
import { PIPELINE_ID, SPECIMEN_PIPELINE, TRACE_ID } from "@/test/handlers";
import { renderHookWithProviders } from "@/test/render";

const RESEARCHING: FetchPipelineResponse = {
  ...SPECIMEN_PIPELINE,
  status: "researching",
  research: null,
};
const SOURCES_READY: FetchPipelineResponse = SPECIMEN_PIPELINE;
const FAILED: FetchPipelineResponse = {
  ...RESEARCHING,
  status: "failed",
  errorCode: "ai_unavailable",
};
const NOT_FOUND = new ApiError({ code: "not_found", message: "Specimen.", traceId: TRACE_ID });

describe("pollIntervalFor", () => {
  it("keeps asking every two seconds while research runs", () => {
    expect(pollIntervalFor(RESEARCHING, null)).toBe(2000);
  });

  it("keeps asking before the first answer comes", () => {
    expect(pollIntervalFor(undefined, null)).toBe(2000);
  });

  it("keeps asking while research runs, even after one read failed", () => {
    expect(pollIntervalFor(RESEARCHING, NOT_FOUND)).toBe(2000);
  });

  it("keeps asking while the pages are saved and read, and stops once the requirements are ready", () => {
    const saving: FetchPipelineResponse = { ...SOURCES_READY, status: "saving_pages" };
    const extracting: FetchPipelineResponse = { ...SOURCES_READY, status: "extracting" };
    const extracted: FetchPipelineResponse = { ...SOURCES_READY, status: "requirements_ready" };

    expect(pollIntervalFor(saving, null)).toBe(2000);
    expect(pollIntervalFor(extracting, null)).toBe(2000);
    expect(pollIntervalFor(extracted, null)).toBe(false);
  });

  it("keeps asking while the rules are drafted, and stops once they are", () => {
    const drafting: FetchPipelineResponse = { ...SOURCES_READY, status: "drafting" };
    const drafted: FetchPipelineResponse = { ...SOURCES_READY, status: "draft" };

    expect(pollIntervalFor(drafting, null)).toBe(2000);
    expect(pollIntervalFor(drafted, null)).toBe(false);
  });

  it("stops asking once the sources are ready or research failed", () => {
    expect(pollIntervalFor(SOURCES_READY, null)).toBe(false);
    expect(pollIntervalFor(FAILED, null)).toBe(false);
  });

  it("stops asking when the pipeline couldn't be read at all", () => {
    expect(pollIntervalFor(undefined, NOT_FOUND)).toBe(false);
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
