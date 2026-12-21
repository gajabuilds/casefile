import { act, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { ApiError, type ApiErrorCode } from "@/api/client";
import {
  setupFailureOf,
  setupPhaseOf,
  type SetupState,
  useSetupPipeline,
} from "@/hooks/useSetupPipeline";
import {
  PIPELINE_ID,
  pipelineFailed,
  pipelineResearching,
  SPECIMEN_RESEARCH,
  TRACE_ID,
} from "@/test/handlers";
import { renderHookWithProviders } from "@/test/render";
import { server } from "@/test/server";

const REQUEST = {
  country: "Saudi Arabia",
  customer: "Individual",
  product: "Investment account",
  instruction: "Check identity and address.",
  sources: [],
};

const ACCEPTED: SetupState = {
  setupStatus: "success",
  setupError: null,
  pipeline: undefined,
  pipelineError: null,
};

function apiError(code: ApiErrorCode, reason: string | null = null) {
  return new ApiError({ code, message: "Specimen failure.", traceId: TRACE_ID, reason });
}

function failedCall(code: ApiErrorCode): SetupState {
  return { ...ACCEPTED, setupStatus: "error", setupError: apiError(code) };
}

function pipelineWith(status: "researching" | "sources_ready" | "failed"): SetupState {
  const errorCode = status === "failed" ? "search_unavailable" : null;
  return { ...ACCEPTED, pipeline: { pipelineId: PIPELINE_ID, status, errorCode, research: null } };
}

describe("setupPhaseOf", () => {
  it("is ready before anything is sent", () => {
    expect(setupPhaseOf({ ...ACCEPTED, setupStatus: "idle" })).toBe("ready");
  });

  it("is checking while the engine answers the call", () => {
    expect(setupPhaseOf({ ...ACCEPTED, setupStatus: "pending" })).toBe("checking");
  });

  it("puts a rejected request at step 1", () => {
    expect(setupPhaseOf(failedCall("request_rejected"))).toBe("rejected");
  });

  it("puts a bad gateway on the call at the check, since research hasn't started", () => {
    expect(setupPhaseOf(failedCall("upstream_failed"))).toBe("check_failed");
  });

  it("calls any other failed call an interruption", () => {
    expect(setupPhaseOf(failedCall("network_error"))).toBe("interrupted");
    expect(setupPhaseOf(failedCall("engine_error"))).toBe("interrupted");
  });

  it("is researching once accepted, until the pipeline says otherwise", () => {
    expect(setupPhaseOf(ACCEPTED)).toBe("researching");
    expect(setupPhaseOf(pipelineWith("researching"))).toBe("researching");
  });

  it("is done when the pipeline's sources are ready", () => {
    expect(setupPhaseOf(pipelineWith("sources_ready"))).toBe("done");
  });

  it("fails the research when the pipeline failed or can't be read", () => {
    expect(setupPhaseOf(pipelineWith("failed"))).toBe("research_failed");
    expect(setupPhaseOf({ ...ACCEPTED, pipelineError: apiError("network_error") })).toBe(
      "research_failed",
    );
  });
});

describe("setupFailureOf", () => {
  it("has no failure while nothing has gone wrong", () => {
    expect(setupFailureOf(pipelineWith("researching"))).toBeNull();
  });

  it("gives the call's code and the engine's reason when step 1 turns the request down", () => {
    const state: SetupState = {
      ...ACCEPTED,
      setupStatus: "error",
      setupError: apiError("request_rejected", "Not KYC."),
    };

    expect(setupFailureOf(state)).toEqual({ code: "request_rejected", reason: "Not KYC." });
  });

  it("gives the pipeline's error code when research failed", () => {
    expect(setupFailureOf(pipelineWith("failed"))).toEqual({
      code: "search_unavailable",
      reason: null,
    });
  });

  it("gives the poll's code when the pipeline can't be read", () => {
    const state = { ...ACCEPTED, pipelineError: apiError("network_error") };

    expect(setupFailureOf(state)).toEqual({ code: "network_error", reason: null });
  });
});

describe("useSetupPipeline", () => {
  it("is done with the new pipeline's id once its research finishes", async () => {
    const { result } = renderHookWithProviders(useSetupPipeline);

    act(() => {
      result.current.mutate(REQUEST);
    });

    await waitFor(() => {
      expect(result.current.phase).toBe("done");
    });
    expect(result.current.pipelineId).toBe(PIPELINE_ID);
    expect(result.current.research).toEqual(SPECIMEN_RESEARCH);
    expect(result.current.data?.traceId).toBe(TRACE_ID);
  });

  it("is researching while the pipeline is still researching", async () => {
    server.use(pipelineResearching());
    const { result } = renderHookWithProviders(useSetupPipeline);

    act(() => {
      result.current.mutate(REQUEST);
    });

    await waitFor(() => {
      expect(result.current.pipelineId).toBe(PIPELINE_ID);
    });
    expect(result.current.phase).toBe("researching");
  });

  it("fails the research with the engine's code when research failed", async () => {
    server.use(pipelineFailed("ai_unavailable"));
    const { result } = renderHookWithProviders(useSetupPipeline);

    act(() => {
      result.current.mutate(REQUEST);
    });

    await waitFor(() => {
      expect(result.current.phase).toBe("research_failed");
    });
    expect(result.current.failure).toEqual({ code: "ai_unavailable", reason: null });
  });
});
