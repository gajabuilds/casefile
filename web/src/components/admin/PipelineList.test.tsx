import { screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { PipelineList } from "@/components/admin/PipelineList";
import { formatCreatedAt } from "@/lib/formatPipeline";
import { PIPELINE_ID, SPECIMEN_PIPELINE_ITEMS } from "@/test/handlers";
import { renderWithProviders } from "@/test/render";

function renderList() {
  const onOpenPipeline = vi.fn();
  const rendered = renderWithProviders(
    <PipelineList pipelines={SPECIMEN_PIPELINE_ITEMS} onOpenPipeline={onOpenPipeline} />,
  );

  return { ...rendered, onOpenPipeline };
}

describe("PipelineList", () => {
  it("shows each pipeline's product, customer and country, in the order given", () => {
    renderList();

    const rows = screen.getAllByRole("link");

    expect(rows).toHaveLength(3);
    expect(rows[0]).toHaveTextContent("Digital wallet · Individual · Singapore");
    expect(rows[1]).toHaveTextContent("Investment account · Individual · Saudi Arabia");
    expect(rows[2]).toHaveTextContent("Remittance · Individual · United Arab Emirates");
  });

  it("names each status in words, not by colour alone", () => {
    renderList();

    expect(screen.getByText("Researching")).toBeInTheDocument();
    expect(screen.getByText("Sources ready")).toBeInTheDocument();
    expect(screen.getByText("Failed")).toBeInTheDocument();
  });

  it("shows when each pipeline was created", () => {
    renderList();

    const createdAt = formatCreatedAt("2026-12-20T09:30:00Z");

    expect(screen.getByRole("link", { name: /Investment account/ })).toHaveTextContent(createdAt);
  });

  it("links each row to its pipeline's own address", () => {
    renderList();

    const row = screen.getByRole("link", { name: /Investment account/ });

    expect(row).toHaveAttribute("href", `/?pipeline=${PIPELINE_ID}`);
  });

  it("opens a pipeline when its row is clicked", async () => {
    const { user, onOpenPipeline } = renderList();

    await user.click(screen.getByRole("link", { name: /Investment account/ }));

    expect(onOpenPipeline).toHaveBeenCalledWith(PIPELINE_ID);
  });

  it("opens a pipeline from the keyboard", async () => {
    const { user, onOpenPipeline } = renderList();

    await user.tab();
    await user.tab();
    await user.keyboard("{Enter}");

    expect(onOpenPipeline).toHaveBeenCalledWith(PIPELINE_ID);
  });
});
