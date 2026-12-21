import { describe, expect, it } from "vitest";

import { ApiError, type ApiErrorCode } from "@/api/client";
import { shouldRetryQuery } from "@/api/queryClient";

function apiError(code: ApiErrorCode) {
  return new ApiError({ code, message: "Specimen failure.", traceId: null });
}

describe("shouldRetryQuery", () => {
  it("retries once when the engine couldn't be reached", () => {
    expect(shouldRetryQuery(0, apiError("network_error"))).toBe(true);
  });

  it("stops after that one retry", () => {
    expect(shouldRetryQuery(1, apiError("network_error"))).toBe(false);
  });

  it("never retries an answer the engine gave", () => {
    expect(shouldRetryQuery(0, apiError("invalid_fields"))).toBe(false);
    expect(shouldRetryQuery(0, apiError("engine_error"))).toBe(false);
  });

  it("never retries an error that didn't come from the engine", () => {
    expect(shouldRetryQuery(0, new TypeError("Specimen bug."))).toBe(false);
  });
});
