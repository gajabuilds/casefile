import { act } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { useCustomerAddress } from "@/hooks/useCustomerAddress";
import { CASE_ID } from "@/test/caseHandlers";
import { PIPELINE_ID } from "@/test/handlers";
import { renderHookWithProviders } from "@/test/render";

describe("useCustomerAddress", () => {
  it("names nothing when the address has no link", () => {
    const { result } = renderHookWithProviders(useCustomerAddress);

    expect(result.current.pipelineId).toBeNull();
    expect(result.current.caseId).toBeNull();
  });

  it("puts a started case in the address, in place of the pipeline", () => {
    window.history.replaceState(null, "", `/?pipeline=${PIPELINE_ID}`);
    const { result } = renderHookWithProviders(useCustomerAddress);
    expect(result.current.pipelineId).toBe(PIPELINE_ID);

    act(() => {
      result.current.openCase(CASE_ID);
    });

    expect(result.current.caseId).toBe(CASE_ID);
    expect(result.current.pipelineId).toBeNull();
    expect(window.location.search).toBe(`?case=${CASE_ID}`);
  });

  it("follows the address when the browser goes back", () => {
    window.history.replaceState(null, "", `/?case=${CASE_ID}`);
    const { result } = renderHookWithProviders(useCustomerAddress);

    // The browser's Back button changes the address, then tells the page with a popstate event.
    act(() => {
      window.history.replaceState(null, "", `/?pipeline=${PIPELINE_ID}`);
      window.dispatchEvent(new PopStateEvent("popstate"));
    });

    expect(result.current.caseId).toBeNull();
    expect(result.current.pipelineId).toBe(PIPELINE_ID);
  });
});
