import { screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { CustomerPage } from "@/pages/CustomerPage";
import {
  CASE_ID,
  pipelineOpenToCustomers,
  startCaseAnswers,
  startCaseNeverAnswers,
  startCaseRecords,
} from "@/test/caseHandlers";
import {
  DRAFTED_PIPELINE,
  PIPELINE_ID,
  pipelineAnswers,
  pipelineMissing,
  pipelineNeverAnswers,
} from "@/test/handlers";
import { renderWithProviders } from "@/test/render";
import { server } from "@/test/server";

/** Open the page as this pipeline's link does. */
function openLink(pipelineId: string | null = PIPELINE_ID, onStarted = vi.fn()) {
  return renderWithProviders(<CustomerPage pipelineId={pipelineId} onStarted={onStarted} />);
}

describe("CustomerPage", () => {
  beforeEach(() => {
    server.use(pipelineOpenToCustomers());
  });

  it("starts a case for who the customer is, and hands it over", async () => {
    const bodies: unknown[] = [];
    const onStarted = vi.fn();
    server.use(startCaseRecords((body) => bodies.push(body)));
    const { user } = openLink(PIPELINE_ID, onStarted);

    expect(await screen.findByRole("heading", { name: "Investment account" })).toBeInTheDocument();
    await user.click(screen.getByRole("checkbox", { name: "Foreign residents" }));
    await user.click(screen.getByRole("button", { name: "Start" }));

    await waitFor(() => {
      expect(onStarted).toHaveBeenCalledWith(CASE_ID);
    });
    expect(bodies).toEqual([{ pipelineId: PIPELINE_ID, customerGroups: ["Foreign residents"] }]);
  });

  it("can't be started twice while it starts", async () => {
    server.use(startCaseNeverAnswers());
    const { user } = openLink();

    await user.click(await screen.findByRole("button", { name: "Start" }));

    expect(await screen.findByRole("button", { name: "Starting…" })).toBeDisabled();
  });

  it("says why when the case doesn't start, and keeps the customer's ticks", async () => {
    server.use(startCaseAnswers(500, { detail: "boom" }));
    const { user } = openLink();

    await user.click(await screen.findByRole("checkbox", { name: "Foreign residents" }));
    await user.click(screen.getByRole("button", { name: "Start" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Something went wrong");
    expect(screen.getByRole("checkbox", { name: "Foreign residents" })).toBeChecked();
    expect(screen.getByRole("button", { name: "Start" })).toBeEnabled();
  });

  it("isn't open until the admin approves the pipeline", async () => {
    server.use(pipelineAnswers(200, DRAFTED_PIPELINE));

    openLink();

    expect(await screen.findByRole("alert")).toHaveTextContent("This isn't open yet");
    expect(screen.queryByRole("button", { name: "Start" })).not.toBeInTheDocument();
  });

  it("says the link doesn't work when it names nothing, with no Retry", async () => {
    server.use(pipelineMissing());

    openLink();

    expect(await screen.findByRole("alert")).toHaveTextContent("This link doesn't work");
    expect(screen.queryByRole("button", { name: "Retry" })).not.toBeInTheDocument();
  });

  it("asks for the full link when the address has none", () => {
    openLink(null);

    expect(screen.getByRole("alert")).toHaveTextContent("Open the link you were sent");
  });

  it("shows it is loading while the engine answers", () => {
    server.use(pipelineNeverAnswers());

    openLink();

    expect(screen.getByRole("status", { name: "Loading" })).toBeInTheDocument();
  });
});
