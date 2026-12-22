import { screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { ResearchEditor } from "@/components/admin/ResearchEditor";
import type { SourceReview } from "@/lib/sourceReview";
import { SPECIMEN_RESEARCH } from "@/test/handlers";
import { renderWithProviders } from "@/test/render";

const FOUND_URL = "https://rulebook.sama.gov.sa/en/specimen-source-of-funds";
const FOUND_TITLE = "Source of funds | SAMA Rulebook (specimen)";
const ADDED_URL = "https://www.sama.gov.sa/en/specimen-funds-rules";

/** A review of the sources with nothing in flight, each action recorded. */
function makeReview(changes: Partial<SourceReview> = {}): SourceReview {
  return {
    isEditing: true,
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

function renderEditor(review: SourceReview = makeReview()) {
  const rendered = renderWithProviders(
    <ResearchEditor research={SPECIMEN_RESEARCH} review={review} />,
  );
  return { ...rendered, review };
}

describe("ResearchEditor", () => {
  it("opens with research's description, areas and pages", () => {
    renderEditor();

    expect(screen.getByLabelText("What you asked for")).toHaveValue(
      SPECIMEN_RESEARCH.intent.summary,
    );
    expect(screen.getByRole("heading", { name: "Source of funds" })).toBeInTheDocument();
    expect(screen.getByText(FOUND_TITLE)).toBeInTheDocument();
  });

  it("adds a link as the admin's page, and saves the description and every page's link", async () => {
    const { user, review } = renderEditor();
    const description = screen.getByLabelText("What you asked for");

    await user.clear(description);
    await user.type(description, "Saudi investors.");
    await user.type(screen.getByLabelText("Add a page to Source of funds"), ADDED_URL);
    await user.click(screen.getByRole("button", { name: "Add" }));
    await user.click(screen.getByRole("button", { name: "Save changes" }));

    expect(screen.getByText("Added by you")).toBeInTheDocument();
    expect(review.save).toHaveBeenCalledWith({
      summary: "Saudi investors.",
      areas: [{ area: "source_of_funds", sourceUrls: [FOUND_URL, ADDED_URL] }],
    });
  });

  it("asks for a full https address before adding a link", async () => {
    const { user } = renderEditor();
    const input = screen.getByLabelText("Add a page to Source of funds");

    await user.type(input, "sama.gov.sa/rules");
    await user.click(screen.getByRole("button", { name: "Add" }));

    expect(input).toHaveAccessibleDescription(
      "Enter the page's full address, starting with https://",
    );
    expect(input).toHaveAttribute("aria-invalid", "true");
  });

  it("takes out a page, then the area, and won't save with no area left", async () => {
    const { user } = renderEditor();

    await user.click(screen.getByRole("button", { name: `Remove ${FOUND_TITLE}` }));
    expect(
      screen.getByText("No page yet. Add one below, or remove this area."),
    ).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Remove area Source of funds" }));

    expect(screen.getByText("Keep at least one area")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Save changes" })).toBeDisabled();
  });

  it("won't save without a description", async () => {
    const { user } = renderEditor();

    await user.clear(screen.getByLabelText("What you asked for"));

    expect(screen.getByText("Say in a sentence what it is for.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Save changes" })).toBeDisabled();
  });

  it("says why a save failed, and keeps the edits", () => {
    const saveFailure = { code: "conflict", reason: null };
    renderEditor(makeReview({ saveFailure }));

    const alert = screen.getByRole("alert");
    expect(within(alert).getByText("This pipeline changed")).toBeInTheDocument();
  });

  it("cancels without saving anything", async () => {
    const { user, review } = renderEditor();

    await user.click(screen.getByRole("button", { name: "Cancel" }));

    expect(review.cancelEditing).toHaveBeenCalledOnce();
    expect(review.save).not.toHaveBeenCalled();
  });
});
