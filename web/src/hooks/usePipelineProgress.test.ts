import { act, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import type { FetchPipelineResponse } from "@/api/builder";
import { ApiError, type ApiErrorCode } from "@/api/client";
import {
  pipelineFailureOf,
  pipelinePhaseOf,
  type PipelineState,
  usePipelineProgress,
} from "@/hooks/usePipelineProgress";
import {
  APPROVED_PIPELINE,
  BLOCKED_PIPELINE,
  DRAFTED_PIPELINE,
  EXTRACT_FAILED_PIPELINE,
  EXTRACTED_PIPELINE,
  PIPELINE_ID,
  pipelineAnswers,
  pipelineFailed,
  pipelineMissing,
  SPECIMEN_PIPELINE,
  TRACE_ID,
} from "@/test/handlers";
import { renderHookWithProviders } from "@/test/render";
import { server } from "@/test/server";

const NOTHING_YET: PipelineState = { pipeline: undefined, pipelineError: null };

function apiError(code: ApiErrorCode) {
  return new ApiError({ code, message: "Specimen failure.", traceId: TRACE_ID });
}

function pipelineWith(status: FetchPipelineResponse["status"]): PipelineState {
  const errorCode = status === "failed" ? "search_unavailable" : null;

  return { pipeline: { ...SPECIMEN_PIPELINE, status, errorCode }, pipelineError: null };
}

describe("pipelinePhaseOf", () => {
  it("is researching before the first answer, and while the pipeline researches", () => {
    expect(pipelinePhaseOf(NOTHING_YET)).toBe("researching");
    expect(pipelinePhaseOf(pipelineWith("researching"))).toBe("researching");
  });

  it("is done when the pipeline's sources are ready", () => {
    expect(pipelinePhaseOf(pipelineWith("sources_ready"))).toBe("done");
  });

  it("follows the saving of the pages, then the listing of their requirements", () => {
    expect(pipelinePhaseOf(pipelineWith("saving_pages"))).toBe("saving");
    expect(pipelinePhaseOf(pipelineWith("extracting"))).toBe("extracting");
    expect(pipelinePhaseOf(pipelineWith("requirements_ready"))).toBe("extracted");
  });

  it("follows the drafting of the rules once the admin asks for them", () => {
    expect(pipelinePhaseOf(pipelineWith("drafting"))).toBe("drafting");
    expect(pipelinePhaseOf({ pipeline: DRAFTED_PIPELINE, pipelineError: null })).toBe("drafted");
  });

  it("is approved, with no failure, once the admin approved the rules", () => {
    const state = { pipeline: APPROVED_PIPELINE, pipelineError: null };

    expect(pipelinePhaseOf(state)).toBe("approved");
    expect(pipelineFailureOf(state)).toBeNull();
  });

  it("fails the drafting, with the engine's code, when the requirements come back with one", () => {
    const pipeline: FetchPipelineResponse = { ...EXTRACTED_PIPELINE, errorCode: "interrupted" };
    const state = { pipeline, pipelineError: null };

    expect(pipelinePhaseOf(state)).toBe("draft_failed");
    expect(pipelineFailureOf(state)).toEqual({ code: "interrupted", reason: null });
  });

  it("fails the listing, with the engine's code, when the sources come back with every page saved", () => {
    const state = { pipeline: EXTRACT_FAILED_PIPELINE, pipelineError: null };

    expect(pipelinePhaseOf(state)).toBe("extract_failed");
    expect(pipelineFailureOf(state)).toEqual({ code: "ai_unavailable", reason: null });
  });

  it("fails the saving when the sources come back with a page that couldn't be saved", () => {
    const state = { pipeline: BLOCKED_PIPELINE, pipelineError: null };

    expect(pipelinePhaseOf(state)).toBe("save_failed");
    expect(pipelineFailureOf(state)).toEqual({ code: "pages_blocked", reason: null });
  });

  it("fails the saving with the engine's code when the saving itself stopped", () => {
    const pipeline: FetchPipelineResponse = { ...SPECIMEN_PIPELINE, errorCode: "interrupted" };
    const state = { pipeline, pipelineError: null };

    expect(pipelinePhaseOf(state)).toBe("save_failed");
    expect(pipelineFailureOf(state)).toEqual({ code: "interrupted", reason: null });
  });

  it("fails the research when the pipeline failed or can't be read", () => {
    expect(pipelinePhaseOf(pipelineWith("failed"))).toBe("research_failed");
    expect(pipelinePhaseOf({ ...NOTHING_YET, pipelineError: apiError("network_error") })).toBe(
      "research_failed",
    );
  });
});

describe("pipelineFailureOf", () => {
  it("has no failure while nothing has gone wrong", () => {
    expect(pipelineFailureOf(pipelineWith("researching"))).toBeNull();
  });

  it("gives the pipeline's error code when research failed", () => {
    expect(pipelineFailureOf(pipelineWith("failed"))).toEqual({
      code: "search_unavailable",
      reason: null,
    });
  });

  it("calls a failed pipeline without a code an engine error", () => {
    const pipeline: FetchPipelineResponse = { ...SPECIMEN_PIPELINE, status: "failed" };

    expect(pipelineFailureOf({ pipeline, pipelineError: null })).toEqual({
      code: "engine_error",
      reason: null,
    });
  });

  it("gives the read's code when the pipeline can't be read", () => {
    const state = { ...NOTHING_YET, pipelineError: apiError("network_error") };

    expect(pipelineFailureOf(state)).toEqual({ code: "network_error", reason: null });
  });
});

describe("usePipelineProgress", () => {
  it("is done with the pipeline once its research has finished", async () => {
    const { result } = renderHookWithProviders(() => usePipelineProgress(PIPELINE_ID));

    await waitFor(() => {
      expect(result.current.phase).toBe("done");
    });
    expect(result.current.pipeline).toEqual(SPECIMEN_PIPELINE);
    expect(result.current.failure).toBeNull();
  });

  it("fails the research with the engine's code when research failed", async () => {
    server.use(pipelineFailed("ai_unavailable"));

    const { result } = renderHookWithProviders(() => usePipelineProgress(PIPELINE_ID));

    await waitFor(() => {
      expect(result.current.phase).toBe("research_failed");
    });
    expect(result.current.failure).toEqual({ code: "ai_unavailable", reason: null });
  });

  it("gives the not_found code for a pipeline that doesn't exist", async () => {
    server.use(pipelineMissing());

    const { result } = renderHookWithProviders(() => usePipelineProgress(PIPELINE_ID));

    await waitFor(() => {
      expect(result.current.error?.code).toBe("not_found");
    });
    expect(result.current.pipeline).toBeUndefined();
  });

  it("reads the pipeline again on retry", async () => {
    server.use(pipelineAnswers(500, { detail: "Internal Server Error" }));
    const { result } = renderHookWithProviders(() => usePipelineProgress(PIPELINE_ID));
    await waitFor(() => {
      expect(result.current.error?.code).toBe("engine_error");
    });

    server.resetHandlers();
    act(() => {
      result.current.retry();
    });

    await waitFor(() => {
      expect(result.current.phase).toBe("done");
    });
  });
});
