import { act, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { useStartDrafting } from "@/hooks/useStartDrafting";
import { PIPELINE_ID, rulesAnswers, rulesDraftedOnceStarted } from "@/test/handlers";
import { renderHookWithProviders } from "@/test/render";
import { server } from "@/test/server";

describe("useStartDrafting", () => {
  it("asks the engine to draft the pipeline's rules", async () => {
    const paths: string[] = [];
    server.use(
      ...rulesDraftedOnceStarted(undefined, (path) => {
        paths.push(path);
      }),
    );
    const { result } = renderHookWithProviders(() => useStartDrafting(PIPELINE_ID));

    act(() => {
      result.current.start();
    });

    await waitFor(() => {
      expect(paths).toEqual([`/api/v1/pipelines/${PIPELINE_ID}/rules`]);
    });
    expect(result.current.startFailure).toBeNull();
  });

  it("gives the code when the engine won't start drafting", async () => {
    server.use(rulesAnswers(409, { detail: "its requirements aren't waiting for rules" }));
    const { result } = renderHookWithProviders(() => useStartDrafting(PIPELINE_ID));

    act(() => {
      result.current.start();
    });

    await waitFor(() => {
      expect(result.current.startFailure?.code).toBe("conflict");
    });
    expect(result.current.isStarting).toBe(false);
  });
});
