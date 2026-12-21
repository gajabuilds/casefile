import { describe, expect, it, vi } from "vitest";

import { useScrollToTop } from "@/hooks/useScrollToTop";
import { renderHookWithProviders } from "@/test/render";

type Props = { view: string };

describe("useScrollToTop", () => {
  it("scrolls to the top when the view changes", () => {
    const { rerender } = renderHookWithProviders(
      ({ view }: Props) => {
        useScrollToTop(view);
      },
      {
        initialProps: { view: "landing" },
      },
    );
    const scrollTo = vi.spyOn(window, "scrollTo");

    rerender({ view: "form" });

    expect(scrollTo).toHaveBeenCalledWith({ top: 0 });
  });

  it("leaves the scroll alone while the view stays the same", () => {
    const { rerender } = renderHookWithProviders(
      ({ view }: Props) => {
        useScrollToTop(view);
      },
      {
        initialProps: { view: "form" },
      },
    );
    const scrollTo = vi.spyOn(window, "scrollTo");

    rerender({ view: "form" });

    expect(scrollTo).not.toHaveBeenCalled();
  });
});
