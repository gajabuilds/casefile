import { screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { CasesPage } from "@/pages/CasesPage";
import { CASE_ID } from "@/test/caseHandlers";
import { renderWithProviders } from "@/test/render";
import { casesAnswer, SPECIMEN_CASE_ITEMS } from "@/test/resultsHandlers";
import { server } from "@/test/server";

function openCases() {
  const onOpenCase = vi.fn();
  return { ...renderWithProviders(<CasesPage onOpenCase={onOpenCase} />), onOpenCase };
}

describe("CasesPage", () => {
  it("lists every case with who the customer is, and marks those that need a decision", async () => {
    server.use(casesAnswer(200, { items: SPECIMEN_CASE_ITEMS }));

    openCases();

    const [first, second] = await screen.findAllByRole("link");
    expect(first).toHaveTextContent("Investment account · Foreign residents · Saudi Arabia");
    expect(first).toHaveTextContent("Needs your decision");
    expect(first).toHaveAttribute("href", `/?case=${CASE_ID}`);
    expect(second).toHaveTextContent("Digital wallet · Singapore");
    expect(second).toHaveTextContent("Collecting documents");
  });

  it("opens a case when its row is clicked", async () => {
    server.use(casesAnswer(200, { items: SPECIMEN_CASE_ITEMS }));
    const { user, onOpenCase } = openCases();

    await user.click(await screen.findByRole("link", { name: /Investment account/ }));

    expect(onOpenCase).toHaveBeenCalledWith(CASE_ID);
  });

  it("says how to get the first case when there are none", async () => {
    server.use(casesAnswer(200, { items: [] }));

    openCases();

    expect(await screen.findByText(/No cases yet/)).toBeInTheDocument();
  });

  it("offers Retry when the list can't be read", async () => {
    server.use(casesAnswer(500, { detail: "Internal Server Error" }));
    const { user } = openCases();
    const retry = await screen.findByRole("button", { name: "Retry" });

    server.use(casesAnswer(200, { items: SPECIMEN_CASE_ITEMS }));
    await user.click(retry);

    expect(await screen.findByRole("list", { name: "Cases" })).toBeInTheDocument();
  });
});
