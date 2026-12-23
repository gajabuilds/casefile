import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { DocumentFacts } from "@/components/customer/DocumentFacts";
import { formatFactValue } from "@/lib/formatFact";
import { EXPIRY_DATE, MISSING_NAME } from "@/test/facts";
import { renderWithProviders } from "@/test/render";

describe("DocumentFacts", () => {
  it("folds the facts to one line, and opens them with their evidence", async () => {
    const { user } = renderWithProviders(<DocumentFacts name="Iqama" facts={[EXPIRY_DATE]} />);
    const value = screen.getByText(formatFactValue(EXPIRY_DATE));

    expect(value).not.toBeVisible();

    await user.click(screen.getByText("What we read"));

    expect(value).toBeVisible();
    expect(screen.getByText("Expiry date")).toBeVisible();
    expect(screen.getByText("Page 1 · “Expiry date 30 November 2027”")).toBeVisible();
  });

  it("says on the line itself how many facts weren't found", () => {
    renderWithProviders(<DocumentFacts name="Iqama" facts={[EXPIRY_DATE, MISSING_NAME]} />);

    expect(screen.getByText(/1 not found/)).toBeVisible();
  });

  it.each([
    ["the document isn't read yet", null],
    ["the checks need nothing from it", []],
  ])("shows nothing when %s", (_reason, facts) => {
    renderWithProviders(<DocumentFacts name="Iqama" facts={facts} />);

    expect(screen.queryByText("What we read")).not.toBeInTheDocument();
  });
});
