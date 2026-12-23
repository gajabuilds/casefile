import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { CustomerGuide } from "@/components/admin/CustomerGuide";
import { SPECIMEN_RULE_SET } from "@/test/handlers";
import { renderWithProviders } from "@/test/render";

describe("CustomerGuide", () => {
  it("lists each document the customer uploads, with what it must be", () => {
    renderWithProviders(<CustomerGuide ruleSet={SPECIMEN_RULE_SET} />);

    const documents = screen.getByRole("list", { name: "Documents for Every customer" });
    expect(within(documents).getByText("Bank statement")).toBeInTheDocument();
    expect(within(documents).getByText("Must be at most 90 days old")).toBeInTheDocument();
    expect(screen.getByText("1 document")).toBeInTheDocument();
  });

  it("keeps a document only some customers have under those customers", () => {
    const iqama = {
      name: "iqama",
      description: "Your residence permit.",
      onlyFor: "Foreign residents",
      facts: [],
    };
    const ruleSet = {
      ...SPECIMEN_RULE_SET,
      documents: [...SPECIMEN_RULE_SET.documents, iqama],
    };
    renderWithProviders(<CustomerGuide ruleSet={ruleSet} />);

    const forResidents = screen.getByRole("list", { name: "Documents for Foreign residents" });
    const forEveryone = screen.getByRole("list", { name: "Documents for Every customer" });
    expect(within(forResidents).getByText("Iqama")).toBeInTheDocument();
    expect(within(forEveryone).queryByText("Iqama")).not.toBeInTheDocument();
  });

  it("says nothing when no document is asked for", () => {
    const ruleSet = { ...SPECIMEN_RULE_SET, documents: [], rules: [] };
    renderWithProviders(<CustomerGuide ruleSet={ruleSet} />);

    expect(
      screen.queryByRole("heading", { name: "What the customer uploads" }),
    ).not.toBeInTheDocument();
  });
});
