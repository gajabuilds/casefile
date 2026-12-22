import { act, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { ApiError, type ApiErrorCode } from "@/api/client";
import {
  setupFailureOf,
  setupPhaseOf,
  type SetupState,
  useSetupPipeline,
} from "@/hooks/useSetupPipeline";
import { PIPELINE_ID, researchRecords, setupAnswers, TRACE_ID } from "@/test/handlers";
import { renderHookWithProviders } from "@/test/render";
import { server } from "@/test/server";

const REQUEST = {
  country: "Saudi Arabia",
  customer: "Individual",
  product: "Investment account",
  instruction: "Check identity and address.",
  sources: [],
};

const ACCEPTED: SetupState = { setupStatus: "success", setupError: null };

function apiError(code: ApiErrorCode, reason: string | null = null) {
  return new ApiError({ code, message: "Specimen failure.", traceId: TRACE_ID, reason });
}

function failedCall(code: ApiErrorCode): SetupState {
  return { setupStatus: "error", setupError: apiError(code) };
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

  it("is researching once accepted, since research starts in the background", () => {
    expect(setupPhaseOf(ACCEPTED)).toBe("researching");
  });
});

describe("setupFailureOf", () => {
  it("has no failure while nothing has gone wrong", () => {
    expect(setupFailureOf(ACCEPTED)).toBeNull();
  });

  it("gives the call's code and the engine's reason when step 1 turns the request down", () => {
    const state: SetupState = {
      setupStatus: "error",
      setupError: apiError("request_rejected", "Not KYC."),
    };

    expect(setupFailureOf(state)).toEqual({ code: "request_rejected", reason: "Not KYC." });
  });

  it("gives the call's code, with no reason, when the call failed", () => {
    expect(setupFailureOf(failedCall("network_error"))).toEqual({
      code: "network_error",
      reason: null,
    });
  });
});

describe("useSetupPipeline", () => {
  it("hands over the new pipeline's id and trace id once the request is accepted", async () => {
    const onAccepted = vi.fn();
    const { result } = renderHookWithProviders(() => useSetupPipeline(onAccepted, null));

    act(() => {
      result.current.mutate(REQUEST);
    });

    await waitFor(() => {
      expect(result.current.phase).toBe("researching");
    });
    expect(onAccepted).toHaveBeenCalledWith(PIPELINE_ID, TRACE_ID);
  });

  it("is rejected, with the engine's reason, when the request isn't about KYC", async () => {
    server.use(setupAnswers(422, { detail: "Not KYC." }));
    const onAccepted = vi.fn();
    const { result } = renderHookWithProviders(() => useSetupPipeline(onAccepted, null));

    act(() => {
      result.current.mutate(REQUEST);
    });

    await waitFor(() => {
      expect(result.current.phase).toBe("rejected");
    });
    expect(result.current.failure).toEqual({ code: "request_rejected", reason: "Not KYC." });
    expect(onAccepted).not.toHaveBeenCalled();
  });

  it("sends an edited request to research its own pipeline again, not to a new one", async () => {
    const paths: string[] = [];
    server.use(
      researchRecords((path) => {
        paths.push(path);
      }),
    );
    const onAccepted = vi.fn();
    const { result } = renderHookWithProviders(() => useSetupPipeline(onAccepted, PIPELINE_ID));

    act(() => {
      result.current.mutate(REQUEST);
    });

    await waitFor(() => {
      expect(onAccepted).toHaveBeenCalledWith(PIPELINE_ID, TRACE_ID);
    });
    expect(paths).toEqual([`/api/v1/pipelines/${PIPELINE_ID}/research`]);
  });
});
