import { screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { ReviewButtons } from "@/components/admin/ReviewButtons";
import type { SourceReview } from "@/lib/sourceReview";
import { renderWithProviders } from "@/test/render";

/** A review of the sources with nothing in flight, each action recorded. */
function makeReview(changes: Partial<SourceReview> = {}): SourceReview {
  return {
    isEditing: false,
    isSaving: false,
    isConfirming: false,
    saveFailure: null,
    confirmFailure: null,
    startEditing: vi.fn(),
    cancelEditing: vi.fn(),
    save: vi.fn(),
    confirm: vi.fn(),
    ...changes,
  };
}

describe("ReviewButtons", () => {
  it("confirms the sources, or starts editing them", async () => {
    const review = makeReview();
    const { user } = renderWithProviders(<ReviewButtons review={review} canConfirm />);

    await user.click(screen.getByRole("button", { name: "Confirm sources" }));
    await user.click(screen.getByRole("button", { name: "Edit sources" }));

    expect(review.confirm).toHaveBeenCalledOnce();
    expect(review.startEditing).toHaveBeenCalledOnce();
  });

  it("won't confirm when the sources can't be confirmed yet", () => {
    renderWithProviders(<ReviewButtons review={makeReview()} canConfirm={false} />);

    expect(screen.getByRole("button", { name: "Confirm sources" })).toBeDisabled();
  });

  it("says the sources are being confirmed while the engine answers", () => {
    const review = makeReview({ isConfirming: true });
    renderWithProviders(<ReviewButtons review={review} canConfirm={false} />);

    expect(screen.getByRole("button", { name: "Confirming…" })).toBeDisabled();
  });
});
