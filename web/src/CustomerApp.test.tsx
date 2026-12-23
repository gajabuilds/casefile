/**
 * The app opened at the customer's name. App picks the customer's app from the hostname, which
 * a test can only set for a whole file, so these tests are apart from App.test.tsx.
 *
 * @vitest-environment-options { "url": "http://customer.casefile.localhost/" }
 */

import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { App } from "@/App";
import { CASE_ID, pipelineOpenToCustomers } from "@/test/caseHandlers";
import { PIPELINE_ID } from "@/test/handlers";
import { renderWithProviders } from "@/test/render";
import { server } from "@/test/server";

describe("App at the customer's address", () => {
  it("shows the customer's page, with nothing of the admin's", async () => {
    server.use(pipelineOpenToCustomers());
    window.history.replaceState(null, "", `/?pipeline=${PIPELINE_ID}`);

    renderWithProviders(<App />);

    expect(await screen.findByRole("button", { name: "Start" })).toBeInTheDocument();
    expect(screen.queryByRole("navigation")).not.toBeInTheDocument();
    expect(screen.queryByText("Pipelines")).not.toBeInTheDocument();
  });

  it("goes from starting a case to its documents, and puts the case in the address", async () => {
    server.use(pipelineOpenToCustomers());
    window.history.replaceState(null, "", `/?pipeline=${PIPELINE_ID}`);
    const { user } = renderWithProviders(<App />);

    await user.click(await screen.findByRole("checkbox", { name: "Foreign residents" }));
    await user.click(screen.getByRole("button", { name: "Start" }));

    const documents = await screen.findByRole("list", { name: "Your documents" });
    expect(within(documents).getByText("Iqama")).toBeInTheDocument();
    expect(window.location.search).toBe(`?case=${CASE_ID}`);
  });

  it("opens the case the address names, as after a refresh", async () => {
    server.use(pipelineOpenToCustomers());
    window.history.replaceState(null, "", `/?case=${CASE_ID}`);

    renderWithProviders(<App />);

    expect(await screen.findByRole("list", { name: "Your documents" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Start" })).not.toBeInTheDocument();
  });

  it("switches to the dark theme", async () => {
    const { user } = renderWithProviders(<App />);

    await user.click(screen.getByRole("button", { name: "Switch to dark theme" }));

    expect(document.documentElement).toHaveClass("dark");
  });
});
