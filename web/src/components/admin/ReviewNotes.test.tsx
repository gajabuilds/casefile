import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import type { ReviewNote } from "@/api/builder";
import { ReviewNotes } from "@/components/admin/ReviewNotes";
import { SPECIMEN_CONFLICT_NOTE } from "@/test/handlers";
import { renderWithProviders } from "@/test/render";

const MISSING_NOTE: ReviewNote = {
  kind: "missing",
  note: "No requirement covers sanctions screening.",
  detail: "You asked for sanctions screening, and no page research found mentions it.",
  isFixed: false,
  requirements: [],
};

const GAP_NOTE: ReviewNote = {
  kind: "gap",
  note: "No requirement found on this area's pages.",
  detail: "Add a page that says what to check, or remove the area.",
  isFixed: false,
  requirements: [],
};

describe("ReviewNotes", () => {
  it("says what is missing, as a note of its own", () => {
    renderWithProviders(<ReviewNotes label="Notes for the whole request" notes={[MISSING_NOTE]} />);

    const notes = screen.getByRole("list", { name: "Notes for the whole request" });
    expect(within(notes).getByText("Something you asked for is missing")).toBeInTheDocument();
    expect(within(notes).getByText(MISSING_NOTE.note)).toBeInTheDocument();
  });

  it("shows why under Details", async () => {
    const { user } = renderWithProviders(
      <ReviewNotes label="Notes for the whole request" notes={[MISSING_NOTE]} />,
    );

    await user.click(screen.getByText("Details"));

    expect(screen.getByText(MISSING_NOTE.detail ?? "")).toBeVisible();
  });

  it("leaves out a mistake Casefile already fixed", () => {
    const fixed = { ...MISSING_NOTE, isFixed: true };

    renderWithProviders(<ReviewNotes label="Notes for the whole request" notes={[fixed]} />);

    expect(screen.queryByRole("list")).not.toBeInTheDocument();
  });

  it("leaves a note about requirements to their own rows", () => {
    renderWithProviders(
      <ReviewNotes label="Notes for Source of funds" notes={[SPECIMEN_CONFLICT_NOTE]} />,
    );

    expect(screen.queryByText(SPECIMEN_CONFLICT_NOTE.note)).not.toBeInTheDocument();
    expect(screen.queryByRole("list")).not.toBeInTheDocument();
  });

  it("shows nothing for a gap, which the requirement list shows", () => {
    renderWithProviders(<ReviewNotes label="Notes for Source of funds" notes={[GAP_NOTE]} />);

    expect(screen.queryByText(GAP_NOTE.note)).not.toBeInTheDocument();
    expect(screen.queryByRole("list")).not.toBeInTheDocument();
  });
});
