import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import type { ReviewNote } from "@/api/builder";
import { RequirementList } from "@/components/admin/RequirementList";
import {
  SPECIMEN_CONFLICT_NOTE,
  SPECIMEN_FIXED_NOTE,
  SPECIMEN_OTHER_REQUIREMENT,
  SPECIMEN_REQUIREMENT,
} from "@/test/handlers";
import { renderWithProviders } from "@/test/render";

const UNCLEAR_NOTE: ReviewNote = {
  kind: "unclear",
  note: "It names no document for source of funds.",
  detail: "It doesn't say which documents show where the money comes from.",
  isFixed: false,
  requirements: [SPECIMEN_REQUIREMENT],
};

function renderList(notes: ReviewNote[] = []) {
  const requirements = [SPECIMEN_REQUIREMENT, SPECIMEN_OTHER_REQUIREMENT];

  return renderWithProviders(
    <RequirementList areaName="Source of funds" requirements={requirements} notes={notes} />,
  );
}

function rowOf(description: string) {
  const list = screen.getByRole("list", { name: "Requirements for Source of funds" });
  const rows = within(list).getAllByRole("listitem");
  const row = rows.find((item) => within(item).queryByText(description) !== null);

  if (row === undefined) {
    throw new Error(`No row says ${description}.`);
  }

  return within(row);
}

describe("RequirementList", () => {
  it("shows each requirement in plain words, one row each", () => {
    renderList();

    const list = screen.getByRole("list", { name: "Requirements for Source of funds" });
    expect(within(list).getByText(SPECIMEN_REQUIREMENT.description)).toBeInTheDocument();
    expect(within(list).getByText(SPECIMEN_OTHER_REQUIREMENT.description)).toBeInTheDocument();
  });

  it("shows the page's own words when the admin opens the quote", async () => {
    const { user } = renderList();
    const row = rowOf(SPECIMEN_REQUIREMENT.description);

    await user.click(row.getByText(/Show the quote from rulebook\.sama\.gov\.sa/));

    expect(row.getByText(SPECIMEN_REQUIREMENT.quote)).toBeVisible();
    const link = row.getByRole("link", { name: /Open the page/ });
    expect(link).toHaveAttribute("href", SPECIMEN_REQUIREMENT.url);
    expect(link).toHaveAttribute("target", "_blank");
  });

  it("puts a note on the row of the requirement it is about, with a label in words", () => {
    renderList([UNCLEAR_NOTE]);

    const unclearRow = rowOf(SPECIMEN_REQUIREMENT.description);
    expect(unclearRow.getByText("Not clear")).toBeInTheDocument();
    expect(unclearRow.getByText(UNCLEAR_NOTE.note)).toBeInTheDocument();
    const otherRow = rowOf(SPECIMEN_OTHER_REQUIREMENT.description);
    expect(otherRow.queryByText(UNCLEAR_NOTE.note)).not.toBeInTheDocument();
  });

  it("puts a conflict on the row of each requirement that disagrees", () => {
    renderList([SPECIMEN_CONFLICT_NOTE]);

    for (const requirement of SPECIMEN_CONFLICT_NOTE.requirements) {
      const row = rowOf(requirement.description);
      expect(row.getByText("Pages disagree")).toBeInTheDocument();
      expect(row.getByText(SPECIMEN_CONFLICT_NOTE.note)).toBeInTheDocument();
    }
  });

  it("leaves a mistake Casefile already fixed off the requirement's row", () => {
    renderList([SPECIMEN_FIXED_NOTE]);

    const row = rowOf(SPECIMEN_REQUIREMENT.description);
    expect(row.queryByText(SPECIMEN_FIXED_NOTE.note)).not.toBeInTheDocument();
  });

  it("says so when the area's pages gave no requirement", () => {
    renderWithProviders(
      <RequirementList areaName="Source of funds" requirements={[]} notes={[]} />,
    );

    expect(screen.getByText("No requirement found")).toBeInTheDocument();
    expect(screen.queryByRole("list")).not.toBeInTheDocument();
  });
});
