import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { RequirementItem } from "@/components/admin/RequirementItem";
import { SPECIMEN_CONFLICT_NOTE, SPECIMEN_REQUIREMENT } from "@/test/handlers";
import { renderWithProviders } from "@/test/render";

describe("RequirementItem", () => {
  it("keeps the page's own words folded until the admin opens them", async () => {
    const { user } = renderWithProviders(
      <ol>
        <RequirementItem requirement={SPECIMEN_REQUIREMENT} notes={[]} />
      </ol>,
    );
    expect(screen.getByText(SPECIMEN_REQUIREMENT.quote)).not.toBeVisible();

    await user.click(screen.getByText(/Show the quote from rulebook\.sama\.gov\.sa/));

    expect(screen.getByText(SPECIMEN_REQUIREMENT.quote)).toBeVisible();
  });

  it("shows no note when the requirement is fine", () => {
    renderWithProviders(
      <ol>
        <RequirementItem requirement={SPECIMEN_REQUIREMENT} notes={[]} />
      </ol>,
    );

    expect(screen.queryByRole("list", { name: "Notes to settle" })).not.toBeInTheDocument();
  });

  it("labels each note in words, with what to settle under the requirement", () => {
    renderWithProviders(
      <ol>
        <RequirementItem requirement={SPECIMEN_REQUIREMENT} notes={[SPECIMEN_CONFLICT_NOTE]} />
      </ol>,
    );

    expect(screen.getByText("Pages disagree")).toBeInTheDocument();
    const notes = screen.getByRole("list", { name: "Notes to settle" });
    expect(notes).toHaveTextContent(SPECIMEN_CONFLICT_NOTE.note);
  });
});
