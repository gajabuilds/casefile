/**
 * The app opened at the customer's name. App picks the customer's app from the hostname, which
 * a test can only set for a whole file, so these tests are apart from App.test.tsx.
 *
 * @vitest-environment-options { "url": "http://customer.casefile.localhost/" }
 */

import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { App } from "@/App";
import { pipelineOpenToCustomers } from "@/test/caseHandlers";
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

  it("switches to the dark theme", async () => {
    const { user } = renderWithProviders(<App />);

    await user.click(screen.getByRole("button", { name: "Switch to dark theme" }));

    expect(document.documentElement).toHaveClass("dark");
  });
});
