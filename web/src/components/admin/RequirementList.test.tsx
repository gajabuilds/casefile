import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { RequirementList } from "@/components/admin/RequirementList";
import { SPECIMEN_REQUIREMENT } from "@/test/handlers";
import { renderWithProviders } from "@/test/render";

describe("RequirementList", () => {
  it("shows each requirement in plain words, with the page's own words under it", () => {
    renderWithProviders(
      <RequirementList areaName="Source of funds" requirements={[SPECIMEN_REQUIREMENT]} />,
    );

    const list = screen.getByRole("list", { name: "Requirements for Source of funds" });
    expect(within(list).getByText(SPECIMEN_REQUIREMENT.description)).toBeInTheDocument();
    expect(within(list).getByText(SPECIMEN_REQUIREMENT.quote)).toBeInTheDocument();
  });

  it("links each requirement to the page it is quoted from, opening in a new tab", () => {
    renderWithProviders(
      <RequirementList areaName="Source of funds" requirements={[SPECIMEN_REQUIREMENT]} />,
    );

    const link = screen.getByRole("link", { name: /rulebook\.sama\.gov\.sa/ });
    expect(link).toHaveAttribute("href", SPECIMEN_REQUIREMENT.url);
    expect(link).toHaveAttribute("target", "_blank");
  });

  it("says so when the area's pages gave no requirement", () => {
    renderWithProviders(<RequirementList areaName="Source of funds" requirements={[]} />);

    expect(screen.getByText("No requirement found")).toBeInTheDocument();
    expect(screen.queryByRole("list")).not.toBeInTheDocument();
  });
});
