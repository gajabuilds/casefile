import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import type { Source } from "@/api/builder";
import { SourceList } from "@/components/admin/SourceList";
import { renderWithProviders } from "@/test/render";

const PDF_URL = "https://www.mas.gov.sg/media/strengthening-controls.pdf";

function makeSource(changes: Partial<Source> = {}): Source {
  return {
    url: "https://www.sama.gov.sa/en-US/specimen-identity",
    title: "Customer identification (specimen)",
    reason: "SAMA's rule on identity checks.",
    quote: "Banks shall verify the identity of every customer.",
    origin: "ai",
    status: "saved",
    problem: null,
    ...changes,
  };
}

describe("SourceList", () => {
  it("shows each page's quote and why research picked it while the admin reviews them", () => {
    const source = makeSource();

    renderWithProviders(<SourceList areaName="Identity" sources={[source]} showsEvidence />);

    const pages = screen.getByRole("list", { name: "Official pages for Identity" });
    expect(within(pages).getByText(source.quote ?? "")).toBeInTheDocument();
    expect(within(pages).getByText(source.reason ?? "")).toBeInTheDocument();
  });

  it("keeps each page to one short row once the requirements carry the evidence", () => {
    const source = makeSource();

    renderWithProviders(
      <SourceList areaName="Identity" sources={[source]} showsEvidence={false} />,
    );

    expect(screen.getByRole("link", { name: /Customer identification/ })).toBeInTheDocument();
    expect(screen.queryByText(source.quote ?? "")).not.toBeInTheDocument();
    expect(screen.queryByText(source.reason ?? "")).not.toBeInTheDocument();
  });

  it("names a page whose title is only its link by its file, in words", () => {
    const source = makeSource({ url: PDF_URL, title: PDF_URL });

    renderWithProviders(
      <SourceList areaName="Identity" sources={[source]} showsEvidence={false} />,
    );

    const link = screen.getByRole("link", { name: /Strengthening controls \(PDF\)/ });
    expect(link).toHaveAttribute("href", PDF_URL);
  });

  it("says which pages the admin added", () => {
    const source = makeSource({ origin: "admin" });

    renderWithProviders(
      <SourceList areaName="Identity" sources={[source]} showsEvidence={false} />,
    );

    expect(screen.getByText("Added by you")).toBeInTheDocument();
  });
});
