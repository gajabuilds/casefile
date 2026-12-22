import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import type { Research } from "@/api/builder";
import { ResearchFindings } from "@/components/admin/ResearchFindings";
import {
  EXTRACTED_PIPELINE,
  SPECIMEN_CONFLICT_NOTE,
  SPECIMEN_FIXED_NOTE,
  SPECIMEN_REQUIREMENT,
  SPECIMEN_RESEARCH,
} from "@/test/handlers";
import { renderWithProviders } from "@/test/render";

const PAGE = {
  url: "https://www.sama.gov.sa/en-US/specimen-identity",
  title: "Customer identification (specimen)",
  reason: "SAMA's rule on identity checks.",
  quote: "Banks shall verify the identity of every customer.",
  origin: "ai" as const,
  status: "pending" as const,
  problem: null,
};

function researchWith(changes: Partial<Research["intent"]>, extraArea = false): Research {
  const intent = { ...SPECIMEN_RESEARCH.intent, ...changes };
  const identity = {
    area: "identity",
    reason: "Every investor proves who they are.",
    sources: [PAGE],
  };
  const areas = extraArea ? [...SPECIMEN_RESEARCH.areas, identity] : SPECIMEN_RESEARCH.areas;

  return { intent, areas };
}

describe("ResearchFindings", () => {
  it("names each KYC area in plain words, with why the request needs it", () => {
    renderWithProviders(<ResearchFindings research={researchWith({})} showsRequirements={false} />);

    expect(screen.getByRole("heading", { name: "Source of funds" })).toBeInTheDocument();
    expect(
      screen.getByText("Saudi rules require checking where an investor's money comes from."),
    ).toBeInTheDocument();
  });

  it("links each official page, opening in a new tab, with the site it is on", () => {
    renderWithProviders(<ResearchFindings research={researchWith({})} showsRequirements={false} />);

    const pages = screen.getByRole("list", { name: "Official pages for Source of funds" });
    const link = within(pages).getByRole("link", { name: /Source of funds \| SAMA Rulebook/ });
    expect(link).toHaveAttribute(
      "href",
      "https://rulebook.sama.gov.sa/en/specimen-source-of-funds",
    );
    expect(link).toHaveAttribute("target", "_blank");
    expect(within(pages).getByText("rulebook.sama.gov.sa")).toBeInTheDocument();
  });

  it("quotes each page's own words, as the evidence it fits its area", () => {
    renderWithProviders(<ResearchFindings research={researchWith({})} showsRequirements={false} />);

    const pages = screen.getByRole("list", { name: "Official pages for Source of funds" });
    const quote = within(pages).getByText(
      "Banks shall establish the source of funds of each investor.",
    );
    expect(quote.closest("blockquote")).toHaveAttribute(
      "cite",
      "https://rulebook.sama.gov.sa/en/specimen-source-of-funds",
    );
  });

  it("shows no quote for a page saved before research quoted its pages", () => {
    const identity = {
      area: "identity",
      reason: "Every investor proves who they are.",
      sources: [{ ...PAGE, quote: null }],
    };
    const research = { intent: SPECIMEN_RESEARCH.intent, areas: [identity] };

    renderWithProviders(<ResearchFindings research={research} showsRequirements={false} />);

    const pages = screen.getByRole("list", { name: "Official pages for Identity" });
    expect(within(pages).getByText(PAGE.reason)).toBeInTheDocument();
    expect(within(pages).queryByRole("blockquote")).not.toBeInTheDocument();
  });

  it("counts the areas and the pages", () => {
    renderWithProviders(
      <ResearchFindings research={researchWith({}, true)} showsRequirements={false} />,
    );

    expect(screen.getByText("2 KYC areas · 2 official pages")).toBeInTheDocument();
  });

  it("says when research found no official page for an area, and counts it", () => {
    const sanctions = {
      area: "sanctions_screening",
      reason: "Customers are screened against sanctions lists.",
      sources: [],
    };
    const research = { ...SPECIMEN_RESEARCH, areas: [...SPECIMEN_RESEARCH.areas, sanctions] };

    renderWithProviders(<ResearchFindings research={research} showsRequirements={false} />);

    expect(screen.getByRole("heading", { name: "Sanctions screening" })).toBeInTheDocument();
    expect(screen.getByText("No official page found")).toBeInTheDocument();
    expect(screen.getByText(/1 with no page/)).toBeInTheDocument();
  });

  it("marks a page the admin added, with no reason or quote", () => {
    const link = "https://www.sama.gov.sa/en/address-rules";
    const added = {
      url: link,
      title: link,
      reason: null,
      quote: null,
      origin: "admin" as const,
      status: "pending" as const,
      problem: null,
    };
    const address = { area: "address", reason: "Where investors live.", sources: [added] };
    const research = { intent: SPECIMEN_RESEARCH.intent, areas: [address] };

    renderWithProviders(<ResearchFindings research={research} showsRequirements={false} />);

    const pages = screen.getByRole("list", { name: "Official pages for Address" });
    expect(within(pages).getByText("Added by you")).toBeInTheDocument();
    expect(within(pages).queryByRole("blockquote")).not.toBeInTheDocument();
  });

  it("says whether each page's copy was saved, and why one couldn't be", () => {
    const saved = { ...PAGE, status: "saved" as const };
    const blocked = {
      ...PAGE,
      url: "https://laws.moj.gov.sa/en/specimen-law",
      status: "blocked" as const,
      problem: "unreachable" as const,
    };
    const research = researchWith({});
    const area = { area: "identity", reason: "Who they are.", sources: [saved, blocked] };

    renderWithProviders(
      <ResearchFindings research={{ ...research, areas: [area] }} showsRequirements={false} />,
    );

    expect(screen.getByText("Saved")).toBeInTheDocument();
    expect(screen.getByText("Couldn't save")).toBeInTheDocument();
    expect(screen.getByText(/couldn't be opened/)).toBeInTheDocument();
  });

  it("shows and counts each area's requirements once step 5 has listed them", () => {
    const research = EXTRACTED_PIPELINE.research ?? SPECIMEN_RESEARCH;
    renderWithProviders(<ResearchFindings research={research} showsRequirements />);

    const requirements = screen.getByRole("list", { name: "Requirements for Source of funds" });
    expect(within(requirements).getByText(SPECIMEN_REQUIREMENT.description)).toBeInTheDocument();
    expect(screen.getByText(/· 1 requirement$/)).toBeInTheDocument();
  });

  it("shows a note on the requirement it is about, and counts what is left to settle", () => {
    const research = EXTRACTED_PIPELINE.research ?? SPECIMEN_RESEARCH;
    const areas = research.areas.map((area) => ({ ...area, notes: [SPECIMEN_CONFLICT_NOTE] }));
    renderWithProviders(<ResearchFindings research={{ ...research, areas }} showsRequirements />);

    const requirements = screen.getByRole("list", { name: "Requirements for Source of funds" });
    expect(within(requirements).getByText("Pages disagree")).toBeInTheDocument();
    expect(within(requirements).getByText(SPECIMEN_CONFLICT_NOTE.note)).toBeInTheDocument();
    expect(screen.getByText("1 requirement · 1 to settle")).toBeInTheDocument();
  });

  it("shows notes about the whole request above the areas", () => {
    const research = EXTRACTED_PIPELINE.research ?? SPECIMEN_RESEARCH;
    const missing = { ...SPECIMEN_CONFLICT_NOTE, kind: "missing" as const, requirements: [] };
    renderWithProviders(
      <ResearchFindings research={{ ...research, notes: [missing] }} showsRequirements />,
    );

    const notes = screen.getByRole("list", { name: "Notes for the whole request" });
    expect(within(notes).getByText("Something you asked for is missing")).toBeInTheDocument();
  });

  it("folds the mistakes Casefile fixed into one line, apart from the questions", () => {
    const research = EXTRACTED_PIPELINE.research ?? SPECIMEN_RESEARCH;
    renderWithProviders(
      <ResearchFindings
        research={{ ...research, notes: [SPECIMEN_FIXED_NOTE] }}
        showsRequirements
      />,
    );

    expect(screen.getByText("Casefile fixed 1 mistake in what it read")).toBeInTheDocument();
    expect(screen.queryByRole("list", { name: "Notes for the whole request" })).toBeNull();
  });

  it("leaves the requirements out before step 5 has listed them", () => {
    renderWithProviders(<ResearchFindings research={researchWith({})} showsRequirements={false} />);

    expect(screen.queryByText("What the pages require")).not.toBeInTheDocument();
    expect(screen.queryByText("No requirement found")).not.toBeInTheDocument();
    expect(screen.queryByRole("list", { name: "Notes for Source of funds" })).toBeNull();
  });
});
