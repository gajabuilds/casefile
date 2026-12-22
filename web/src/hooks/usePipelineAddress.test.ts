import { act } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { usePipelineAddress } from "@/hooks/usePipelineAddress";
import { PIPELINE_ID } from "@/test/handlers";
import { renderHookWithProviders } from "@/test/render";

describe("usePipelineAddress", () => {
  it("names no pipeline when the address has none", () => {
    const { result } = renderHookWithProviders(usePipelineAddress);

    expect(result.current.pipelineId).toBeNull();
  });

  it("starts from the pipeline the address names, as after a refresh", () => {
    window.history.replaceState(null, "", `/?pipeline=${PIPELINE_ID}`);

    const { result } = renderHookWithProviders(usePipelineAddress);

    expect(result.current.pipelineId).toBe(PIPELINE_ID);
  });

  it("puts an opened pipeline in the address", () => {
    const { result } = renderHookWithProviders(usePipelineAddress);

    act(() => {
      result.current.openPipeline(PIPELINE_ID);
    });

    expect(result.current.pipelineId).toBe(PIPELINE_ID);
    expect(window.location.search).toBe(`?pipeline=${PIPELINE_ID}`);
  });

  it("takes a closed pipeline out of the address", () => {
    window.history.replaceState(null, "", `/?pipeline=${PIPELINE_ID}`);
    const { result } = renderHookWithProviders(usePipelineAddress);

    act(() => {
      result.current.closePipeline();
    });

    expect(result.current.pipelineId).toBeNull();
    expect(window.location.search).toBe("");
  });

  it("follows the address when the browser goes back", () => {
    const { result } = renderHookWithProviders(usePipelineAddress);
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
