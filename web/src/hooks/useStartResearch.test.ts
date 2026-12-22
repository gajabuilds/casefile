import { act, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { useStartResearch } from "@/hooks/useStartResearch";
import { PIPELINE_ID, researchAnswers, researchRecords, TRACE_ID } from "@/test/handlers";
import { renderHookWithProviders } from "@/test/render";
import { server } from "@/test/server";

const REQUEST = {
  country: "Saudi Arabia",
  customer: "Individual",
  product: "Investment account",
  instruction: "Onboard Saudi investors with identity checks.",
  sources: [],
};

describe("useStartResearch", () => {
  it("asks the engine to research the pipeline again with the request", async () => {
    const calls: { path: string; body: unknown }[] = [];
    server.use(
      researchRecords((path, body) => {
        calls.push({ path, body });
      }),
    );
    const { result } = renderHookWithProviders(() => useStartResearch());

    act(() => {
      result.current.mutate({ pipelineId: PIPELINE_ID, request: REQUEST });
    });

    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });
    expect(calls).toEqual([{ path: `/api/v1/pipelines/${PIPELINE_ID}/research`, body: REQUEST }]);
    expect(result.current.data?.traceId).toBe(TRACE_ID);
  });

  it("fails with conflict while the pipeline's research still runs", async () => {
    server.use(researchAnswers(409, { detail: "still running" }));
    const { result } = renderHookWithProviders(() => useStartResearch());

    act(() => {
      result.current.mutate({ pipelineId: PIPELINE_ID, request: REQUEST });
    });

    await waitFor(() => {
      expect(result.current.error?.code).toBe("conflict");
    });
  });
});
