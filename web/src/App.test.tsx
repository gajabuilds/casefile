import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { App } from "@/App";
import { pipelineOpenToCustomers } from "@/test/caseHandlers";
import {
  healthUnreachable,
  listSpecimens,
  PIPELINE_ID,
  pipelineFailed,
  researchRecords,
  TRACE_ID,
} from "@/test/handlers";
import { renderWithProviders } from "@/test/render";
import { caseInReview, casesAnswer, SPECIMEN_CASE_ITEMS } from "@/test/resultsHandlers";
import { server } from "@/test/server";

const PIPELINE_SEARCH = `?pipeline=${PIPELINE_ID}`;

describe("App", () => {
  it("lays out the sidebar, the breadcrumb and the Pipelines page", () => {
    renderWithProviders(<App />);

    expect(screen.getByRole("link", { name: "Pipelines" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("navigation", { name: "Breadcrumb" })).toHaveTextContent(
      "SetupPipelines",
    );
    expect(screen.getByRole("heading", { name: "KYC pipelines" })).toBeInTheDocument();
  });

  it("shows the engine online once the health check passes", async () => {
    renderWithProviders(<App />);

    expect(await screen.findByText("Engine online")).toBeInTheDocument();
  });

  it("shows the engine offline when it can't be reached", async () => {
    server.use(healthUnreachable());

    renderWithProviders(<App />);

    expect(await screen.findByText("Engine offline")).toBeInTheDocument();
  });

  it("switches to the dark theme and remembers the choice", async () => {
    const { user } = renderWithProviders(<App />);

    await user.click(screen.getByRole("button", { name: "Switch to dark theme" }));

    expect(document.documentElement).toHaveClass("dark");
    expect(window.localStorage.getItem("casefile-theme")).toBe("dark");
    expect(screen.getByRole("button", { name: "Switch to light theme" })).toBeInTheDocument();
  });

  it("starts from the theme the user chose last time", () => {
    window.localStorage.setItem("casefile-theme", "dark");

    renderWithProviders(<App />);

    expect(document.documentElement).toHaveClass("dark");
  });

  it("opens the pipeline the address names, as after a refresh, with no reference", async () => {
    window.history.replaceState(null, "", `/${PIPELINE_SEARCH}`);

    renderWithProviders(<App />);

    expect(
      await screen.findByRole("heading", { name: "Sources ready for your review" }),
    ).toBeInTheDocument();
    expect(screen.getByText(PIPELINE_ID)).toBeInTheDocument();
    expect(screen.queryByText(/Reference:/)).not.toBeInTheDocument();
  });

  it("opens a pipeline from the list, and puts it in the address", async () => {
    server.use(listSpecimens());
    const { user } = renderWithProviders(<App />);

    await user.click(await screen.findByRole("link", { name: /Investment account/ }));

    expect(
      await screen.findByRole("heading", { name: "Sources ready for your review" }),
    ).toBeInTheDocument();
    expect(window.location.search).toBe(PIPELINE_SEARCH);
  });

  it("opens a new pipeline's page, with its reference, once the engine accepts it", async () => {
    const { user } = renderWithProviders(<App />);

    await user.click(await screen.findByRole("button", { name: /Investment account/ }));
    await user.click(screen.getByRole("button", { name: "Set up pipeline" }));

    expect(
      await screen.findByRole("heading", { name: "Sources ready for your review" }),
    ).toBeInTheDocument();
    expect(screen.getByText(TRACE_ID)).toBeInTheDocument();
    expect(window.location.search).toBe(PIPELINE_SEARCH);
  });

  it("opens a case from the list of cases, and goes back to the list", async () => {
    window.history.replaceState(null, "", "/?page=cases");
    server.use(
      casesAnswer(200, { items: SPECIMEN_CASE_ITEMS }),
      ...caseInReview(),
      pipelineOpenToCustomers(),
    );
    const { user } = renderWithProviders(<App />);
    expect(screen.getByRole("link", { name: "Cases" })).toHaveAttribute("aria-current", "page");

    await user.click(await screen.findByRole("link", { name: /Investment account/ }));
    await user.click(await screen.findByRole("button", { name: "Cases" }));

    expect(await screen.findByRole("list", { name: "Cases" })).toBeInTheDocument();
    expect(window.location.search).toBe("?page=cases");
  });

  it("goes back to the list from a pipeline, and takes it out of the address", async () => {
    window.history.replaceState(null, "", `/${PIPELINE_SEARCH}`);
    const { user } = renderWithProviders(<App />);
    await screen.findByRole("heading", { name: "Sources ready for your review" });

    await user.click(screen.getByRole("button", { name: "Back to pipelines" }));

    expect(
      await screen.findByRole("heading", { name: "Set up your first KYC process" }),
    ).toBeInTheDocument();
    expect(window.location.search).toBe("");
  });

  it("opens a failed pipeline's request in the form, filled in, to edit it", async () => {
    window.history.replaceState(null, "", `/${PIPELINE_SEARCH}`);
    server.use(pipelineFailed("ai_unavailable"));
    const { user } = renderWithProviders(<App />);
    await screen.findByRole("alert");

    await user.click(screen.getByRole("button", { name: "Edit request" }));

    expect(screen.getByRole("heading", { name: "Edit request" })).toBeInTheDocument();
    expect(screen.getByLabelText("Country")).toHaveValue("Saudi Arabia");
    expect(screen.getByLabelText("Product")).toHaveValue("Investment account");
  });

  it("researches the same pipeline again with the edited request, and opens it", async () => {
    window.history.replaceState(null, "", `/${PIPELINE_SEARCH}`);
    const paths: string[] = [];
    server.use(
      pipelineFailed("ai_unavailable"),
      researchRecords((path) => {
        paths.push(path);
      }),
    );
    const { user } = renderWithProviders(<App />);
    await screen.findByRole("alert");
    await user.click(screen.getByRole("button", { name: "Edit request" }));

    await user.click(screen.getByRole("button", { name: "Check and research again" }));

    const title = "Saudi Arabia · Investment account";
    expect(await screen.findByRole("heading", { name: title })).toBeInTheDocument();
    expect(window.location.search).toBe(PIPELINE_SEARCH);
    expect(paths).toEqual([`/api/v1/pipelines/${PIPELINE_ID}/research`]);
  });

  it("opens an empty form to set up another pipeline", async () => {
    window.history.replaceState(null, "", `/${PIPELINE_SEARCH}`);
    const { user } = renderWithProviders(<App />);
    await screen.findByRole("heading", { name: "Sources ready for your review" });

    await user.click(screen.getByRole("button", { name: "Set up another pipeline" }));

    expect(screen.getByRole("heading", { name: "New KYC pipeline" })).toBeInTheDocument();
    expect(screen.getByLabelText("Country")).toHaveValue("");
  });
});
