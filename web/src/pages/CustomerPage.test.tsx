import { screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";

import { CustomerPage } from "@/pages/CustomerPage";
import {
  CASE_ID,
  caseAnswers,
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

/** Open the page at this address, as following a link does. */
function openAt(search: string) {
  window.history.replaceState(null, "", `/${search}`);
  return renderWithProviders(<CustomerPage />);
}

describe("CustomerPage", () => {
  beforeEach(() => {
    server.use(pipelineOpenToCustomers());
  });

  it("starts a case for who the customer is, then lists only their documents", async () => {
    const bodies: unknown[] = [];
    server.use(startCaseRecords((body) => bodies.push(body)));
    const { user } = openAt(`?pipeline=${PIPELINE_ID}`);

    expect(await screen.findByRole("heading", { name: "Investment account" })).toBeInTheDocument();
    await user.click(screen.getByRole("checkbox", { name: "Foreign residents" }));
    await user.click(screen.getByRole("button", { name: "Start" }));

    const documents = await screen.findByRole("list", { name: "Your documents" });
    expect(within(documents).getByText("Bank statement")).toBeInTheDocument();
    expect(within(documents).getByText("Iqama")).toBeInTheDocument();
    expect(within(documents).queryByText("National ID")).not.toBeInTheDocument();
    expect(bodies).toEqual([{ pipelineId: PIPELINE_ID, customerGroups: ["Foreign residents"] }]);
    expect(window.location.search).toBe(`?case=${CASE_ID}`);
  });

  it("opens the case the address names, as after a refresh", async () => {
    openAt(`?case=${CASE_ID}`);

    const documents = await screen.findByRole("list", { name: "Your documents" });
    expect(within(documents).getByText("Iqama")).toBeInTheDocument();
    expect(screen.getByText(CASE_ID)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Start" })).not.toBeInTheDocument();
  });

  it("can't be started twice while it starts", async () => {
    server.use(startCaseNeverAnswers());
    const { user } = openAt(`?pipeline=${PIPELINE_ID}`);

    await user.click(await screen.findByRole("button", { name: "Start" }));

    expect(await screen.findByRole("button", { name: "Starting…" })).toBeDisabled();
  });

  it("says why when the case doesn't start, and keeps the customer's ticks", async () => {
    server.use(startCaseAnswers(500, { detail: "boom" }));
    const { user } = openAt(`?pipeline=${PIPELINE_ID}`);

    await user.click(await screen.findByRole("checkbox", { name: "Foreign residents" }));
    await user.click(screen.getByRole("button", { name: "Start" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Something went wrong");
    expect(screen.getByRole("checkbox", { name: "Foreign residents" })).toBeChecked();
    expect(screen.getByRole("button", { name: "Start" })).toBeEnabled();
  });

  it("isn't open until the admin approves the pipeline", async () => {
    server.use(pipelineAnswers(200, DRAFTED_PIPELINE));

    openAt(`?pipeline=${PIPELINE_ID}`);

    expect(await screen.findByRole("alert")).toHaveTextContent("This isn't open yet");
    expect(screen.queryByRole("button", { name: "Start" })).not.toBeInTheDocument();
  });

  it("says the link doesn't work when it names nothing, with no Retry", async () => {
    server.use(pipelineMissing());

    openAt(`?pipeline=${PIPELINE_ID}`);

    expect(await screen.findByRole("alert")).toHaveTextContent("This link doesn't work");
    expect(screen.queryByRole("button", { name: "Retry" })).not.toBeInTheDocument();
  });

  it("says the link doesn't work when the case is missing", async () => {
    server.use(caseAnswers(404, { detail: "case not found" }));

    openAt(`?case=${CASE_ID}`);

    expect(await screen.findByRole("alert")).toHaveTextContent("This link doesn't work");
  });

  it("loads the case again when the customer retries", async () => {
    server.use(caseAnswers(500, { detail: "boom" }));
    const { user } = openAt(`?case=${CASE_ID}`);
    const retry = await screen.findByRole("button", { name: "Retry" });

    server.resetHandlers();
    server.use(pipelineOpenToCustomers());
    await user.click(retry);

    expect(await screen.findByRole("list", { name: "Your documents" })).toBeInTheDocument();
  });

  it("asks for the full link when the address has none", () => {
    openAt("");

    expect(screen.getByRole("alert")).toHaveTextContent("Open the link you were sent");
  });

  it("shows it is loading while the engine answers", () => {
    server.use(pipelineNeverAnswers());

    openAt(`?pipeline=${PIPELINE_ID}`);

    expect(screen.getByRole("status", { name: "Loading your documents" })).toBeInTheDocument();
  });
});
