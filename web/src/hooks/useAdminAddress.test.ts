import { act } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { useAdminAddress } from "@/hooks/useAdminAddress";
import { CASE_ID } from "@/test/caseHandlers";
import { PIPELINE_ID } from "@/test/handlers";
import { renderHookWithProviders } from "@/test/render";

describe("useAdminAddress", () => {
  it("names no pipeline when the address has none", () => {
    const { result } = renderHookWithProviders(useAdminAddress);

    expect(result.current.pipelineId).toBeNull();
  });

  it("starts from the pipeline the address names, as after a refresh", () => {
    window.history.replaceState(null, "", `/?pipeline=${PIPELINE_ID}`);

    const { result } = renderHookWithProviders(useAdminAddress);

    expect(result.current.pipelineId).toBe(PIPELINE_ID);
  });

  it("puts an opened pipeline in the address", () => {
    const { result } = renderHookWithProviders(useAdminAddress);

    act(() => {
      result.current.openPipeline(PIPELINE_ID);
    });

    expect(result.current.pipelineId).toBe(PIPELINE_ID);
    expect(window.location.search).toBe(`?pipeline=${PIPELINE_ID}`);
  });

  it("takes a closed pipeline out of the address", () => {
    window.history.replaceState(null, "", `/?pipeline=${PIPELINE_ID}`);
    const { result } = renderHookWithProviders(useAdminAddress);

    act(() => {
      result.current.closePipeline();
    });

    expect(result.current.pipelineId).toBeNull();
    expect(window.location.search).toBe("");
  });

  it("is on the cases once a case is open, and stays there when it closes", () => {
    const { result } = renderHookWithProviders(useAdminAddress);

    act(() => {
      result.current.openCase(CASE_ID);
    });

    expect(result.current).toMatchObject({ section: "cases", caseId: CASE_ID, pipelineId: null });
    expect(window.location.search).toBe(`?case=${CASE_ID}`);

    act(() => {
      result.current.closeCase();
    });

    expect(result.current).toMatchObject({ section: "cases", caseId: null });
    expect(window.location.search).toBe("?page=cases");
  });

  it("follows the address when the browser goes back", () => {
    const { result } = renderHookWithProviders(useAdminAddress);
    act(() => {
      result.current.openPipeline(PIPELINE_ID);
    });

    // The browser's Back button changes the address, then tells the page with a popstate event.
    act(() => {
      window.history.replaceState(null, "", "/");
      window.dispatchEvent(new PopStateEvent("popstate"));
    });

    expect(result.current.pipelineId).toBeNull();
  });
});
