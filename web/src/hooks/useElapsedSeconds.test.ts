import { act } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { useElapsedSeconds } from "@/hooks/useElapsedSeconds";
import { renderHookWithProviders } from "@/test/render";

const START = new Date("2026-12-21T09:30:00Z").getTime();

type Props = { isRunning: boolean };

// This hook reads the clock, so these tests use a fake one that only moves when told to.
describe("useElapsedSeconds", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(START);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("counts whole seconds while running", () => {
    const { result } = renderHookWithProviders(() => useElapsedSeconds(START, true));

    act(() => {
      vi.advanceTimersByTime(3_000);
    });

    expect(result.current).toBe(3);
  });

  it("holds its last value once the work stops", () => {
    const { result, rerender } = renderHookWithProviders(
      ({ isRunning }: Props) => useElapsedSeconds(START, isRunning),
      { initialProps: { isRunning: true } },
    );
    act(() => {
      vi.advanceTimersByTime(5_000);
    });

    rerender({ isRunning: false });
    act(() => {
      vi.advanceTimersByTime(10_000);
    });

    expect(result.current).toBe(5);
  });

  it("never counts below zero right after a new start", () => {
    const laterStart = START + 4_000;

    const { result } = renderHookWithProviders(() => useElapsedSeconds(laterStart, true));

    expect(result.current).toBe(0);
  });
});
