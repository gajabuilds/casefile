import { act, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { ApiError, type ApiErrorCode } from "@/api/client";
import { setupPhaseOf, useSetupPipeline } from "@/hooks/useSetupPipeline";
import { PIPELINE_ID, TRACE_ID } from "@/test/handlers";
import { renderHookWithProviders } from "@/test/render";

const REQUEST = {
  country: "Saudi Arabia",
  customer: "Individual",
  product: "Investment account",
  instruction: "Check identity and address.",
  sources: [],
};

function apiError(code: ApiErrorCode) {
  return new ApiError({ code, message: "Specimen failure.", traceId: TRACE_ID });
}

describe("setupPhaseOf", () => {
  it("is ready before anything is sent", () => {
    expect(setupPhaseOf("idle", null)).toBe("ready");
  });

  it("is running while the engine works", () => {
    expect(setupPhaseOf("pending", null)).toBe("running");
  });

  it("puts a rejected request at step 1", () => {
    expect(setupPhaseOf("error", apiError("request_rejected"))).toBe("rejected");
  });

  it("puts a failure of the AI or the search at step 2", () => {
    expect(setupPhaseOf("error", apiError("upstream_failed"))).toBe("research_failed");
  });

  it("calls any other failure an interruption", () => {
    expect(setupPhaseOf("error", apiError("network_error"))).toBe("interrupted");
    expect(setupPhaseOf("error", apiError("engine_error"))).toBe("interrupted");
  });
});

describe("useSetupPipeline", () => {
  it("is done with the new pipeline's id and trace id once the engine answers", async () => {
    const { result } = renderHookWithProviders(useSetupPipeline);

    act(() => {
      result.current.mutate(REQUEST);
    });

    await waitFor(() => {
      expect(result.current.phase).toBe("done");
    });
    expect(result.current.data).toEqual({ data: { pipelineId: PIPELINE_ID }, traceId: TRACE_ID });
  });
});
