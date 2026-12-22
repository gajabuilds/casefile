import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { FixedNotes } from "@/components/admin/FixedNotes";
import { SPECIMEN_CONFLICT_NOTE, SPECIMEN_FIXED_NOTE, SPECIMEN_REQUIREMENT } from "@/test/handlers";
import { renderWithProviders } from "@/test/render";

describe("FixedNotes", () => {
  it("folds the fixes to one line that counts them", () => {
    renderWithProviders(<FixedNotes notes={[SPECIMEN_FIXED_NOTE, SPECIMEN_CONFLICT_NOTE]} />);

    expect(screen.getByText("Casefile fixed 1 mistake in what it read")).toBeInTheDocument();
    expect(screen.getByText("Removed a repeat")).not.toBeVisible();
  });

  it("shows what Casefile did and what it first read, once opened", async () => {
    const { user } = renderWithProviders(<FixedNotes notes={[SPECIMEN_FIXED_NOTE]} />);

    await user.click(screen.getByText("Casefile fixed 1 mistake in what it read"));
    await user.click(screen.getByText("Details"));

    const firstRead = screen.getByRole("list", { name: "As Casefile first read it" });
    expect(screen.getByText("Removed a repeat")).toBeVisible();
    expect(within(firstRead).getByText(SPECIMEN_REQUIREMENT.description)).toBeVisible();
  });

  it("shows nothing when Casefile fixed nothing", () => {
    renderWithProviders(<FixedNotes notes={[SPECIMEN_CONFLICT_NOTE]} />);

    expect(screen.queryByText(/Casefile fixed/)).not.toBeInTheDocument();
  });
});
