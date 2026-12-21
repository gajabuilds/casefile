import { screen, within } from "@testing-library/react";
import type { UserEvent } from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { AdminPage } from "@/pages/AdminPage";
import {
  PIPELINE_ID,
  pipelineFailed,
  pipelineResearching,
  setupAnswers,
  setupNeverAnswers,
  setupRecords,
  setupUnreachable,
  SPECIMEN_RESEARCH,
  TRACE_ID,
} from "@/test/handlers";
import { renderWithProviders } from "@/test/render";
import { server } from "@/test/server";

/** Start from the Saudi investment account example and send it. */
async function submitExample(user: UserEvent) {
  await user.click(screen.getByRole("button", { name: /Investment account/ }));
  await user.click(screen.getByRole("button", { name: "Set up pipeline" }));
}

describe("AdminPage", () => {
  it("shows the welcome card while there are no pipelines yet", () => {
    renderWithProviders(<AdminPage />);

    expect(screen.getByRole("heading", { name: "KYC pipelines" })).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Set up your first KYC process" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "New pipeline" })).toBeInTheDocument();
  });

  it("opens an empty form for a new pipeline", async () => {
    const { user } = renderWithProviders(<AdminPage />);

    await user.click(screen.getByRole("button", { name: "New pipeline" }));

    expect(screen.getByRole("heading", { name: "New KYC pipeline" })).toBeInTheDocument();
    expect(screen.getByLabelText("Country")).toHaveValue("");
  });

  it("fills the form from an example", async () => {
    const { user } = renderWithProviders(<AdminPage />);

    await user.click(screen.getByRole("button", { name: /Remittance/ }));

    expect(screen.getByLabelText("Country")).toHaveValue("United Arab Emirates");
    expect(screen.getByLabelText("Product")).toHaveValue("Remittance");
  });

  it("shows the check running, beside the request, while the engine checks it", async () => {
    server.use(setupNeverAnswers());
    const { user } = renderWithProviders(<AdminPage />);

    await submitExample(user);

    expect(
      await screen.findByRole("heading", { name: "Checking your request" }),
    ).toBeInTheDocument();
    expect(screen.getAllByText("Running")).toHaveLength(1);
    expect(screen.getByRole("timer")).toHaveAccessibleName(/Elapsed: 0:0\d/);
    const summary = screen.getByRole("region", { name: "Your request" });
    expect(within(summary).getByText("Saudi Arabia")).toBeInTheDocument();
  });

  it("marks the check done and research running once the engine accepts the request", async () => {
    server.use(pipelineResearching());
    const { user } = renderWithProviders(<AdminPage />);

    await submitExample(user);

    expect(
      await screen.findByRole("heading", { name: "Researching official sources" }),
    ).toBeInTheDocument();
    expect(screen.getAllByText("Done")).toHaveLength(1);
    expect(screen.getAllByText("Running")).toHaveLength(1);
  });

  it("sends the request trimmed, with the sources split into links", async () => {
    const received: unknown[] = [];
    server.use(setupRecords((body) => received.push(body)));
    const { user } = renderWithProviders(<AdminPage />);
    await user.click(screen.getByRole("button", { name: /Investment account/ }));

    await user.type(screen.getByLabelText(/Sources/), "  https://www.sama.gov.sa/en-US/Laws  ");
    await user.click(screen.getByRole("button", { name: "Set up pipeline" }));

    await screen.findByRole("heading", { name: "Pipeline set up" });
    expect(received).toEqual([
      {
        country: "Saudi Arabia",
        customer: "Individual",
        product: "Investment account",
        instruction:
          "Onboard Saudi resident investors. We need identity, address and source of funds checks.",
        sources: ["https://www.sama.gov.sa/en-US/Laws"],
      },
    ]);
  });

  it("shows the new pipeline's id and the reference when the setup succeeds", async () => {
    const { user } = renderWithProviders(<AdminPage />);

    await submitExample(user);

    expect(await screen.findByRole("heading", { name: "Pipeline set up" })).toBeInTheDocument();
    expect(screen.getByText(PIPELINE_ID)).toBeInTheDocument();
    expect(screen.getByText(TRACE_ID)).toBeInTheDocument();
    expect(screen.getAllByText("Done")).toHaveLength(2);
  });

  it("shows what research found once the sources are ready", async () => {
    const { user } = renderWithProviders(<AdminPage />);

    await submitExample(user);

    const findings = await screen.findByRole("region", { name: "What research found" });
    expect(within(findings).getByText(SPECIMEN_RESEARCH.intent.summary)).toBeInTheDocument();
    expect(within(findings).getByRole("heading", { name: "Source of funds" })).toBeInTheDocument();
  });

  it("shows no findings while research still runs", async () => {
    server.use(pipelineResearching());
    const { user } = renderWithProviders(<AdminPage />);

    await submitExample(user);
    await screen.findByRole("heading", { name: "Researching official sources" });

    expect(screen.queryByRole("region", { name: "What research found" })).not.toBeInTheDocument();
  });

  it("shows why a request isn't about KYC, and keeps what was typed for editing", async () => {
    const reason = "This asks for a travel itinerary, not a KYC process.";
    server.use(setupAnswers(422, { detail: reason }));
    const { user } = renderWithProviders(<AdminPage />);

    await submitExample(user);

    expect(await screen.findByText(reason)).toBeInTheDocument();
    expect(screen.getByText(TRACE_ID)).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Edit request" }));

    expect(screen.getByLabelText("Country")).toHaveValue("Saudi Arabia");
  });

  it("goes back to the form with the fields the engine turned down", async () => {
    const detail = [{ type: "string_too_short", loc: ["body", "product"], msg: "Too short" }];
    server.use(setupAnswers(422, { detail }));
    const { user } = renderWithProviders(<AdminPage />);

    await submitExample(user);

    expect(await screen.findByRole("alert")).toHaveTextContent("Some fields weren't accepted");
    expect(screen.getByLabelText("Product")).toHaveAccessibleDescription(
      "Enter the product, such as an investment account.",
    );
  });

  it("fails the check on a bad gateway, and retries", async () => {
    server.use(setupAnswers(502, { detail: "step 1: no answer within 15 seconds" }));
    const { user } = renderWithProviders(<AdminPage />);
    await submitExample(user);
    expect(await screen.findByRole("alert")).toHaveTextContent("The check didn't finish");

    server.resetHandlers();
    await user.click(screen.getByRole("button", { name: "Retry" }));

    expect(await screen.findByRole("heading", { name: "Pipeline set up" })).toBeInTheDocument();
  });

  it("fails the research step when research fails in the background, and tries again", async () => {
    server.use(pipelineFailed("search_unavailable"));
    const { user } = renderWithProviders(<AdminPage />);
    await submitExample(user);
    expect(await screen.findByRole("alert")).toHaveTextContent("Research didn't finish");

    server.resetHandlers();
    await user.click(screen.getByRole("button", { name: "Try again" }));

    expect(await screen.findByRole("heading", { name: "Pipeline set up" })).toBeInTheDocument();
  });

  it("shows a plain error with Retry when the engine fails", async () => {
    server.use(setupAnswers(500, { detail: "Internal Server Error" }));
    const { user } = renderWithProviders(<AdminPage />);

    await submitExample(user);

    expect(await screen.findByRole("alert")).toHaveTextContent("The engine hit a problem");
    expect(screen.getByRole("button", { name: "Retry" })).toBeInTheDocument();
  });

  it("shows a plain error with Retry, and no reference, when the engine can't be reached", async () => {
    server.use(setupUnreachable());
    const { user } = renderWithProviders(<AdminPage />);

    await submitExample(user);

    expect(await screen.findByRole("alert")).toHaveTextContent("Can't reach the engine");
    expect(screen.getByRole("button", { name: "Retry" })).toBeInTheDocument();
    expect(screen.queryByText(/Reference:/)).not.toBeInTheDocument();
  });

  it("goes back to the welcome card from a finished setup", async () => {
    const { user } = renderWithProviders(<AdminPage />);
    await submitExample(user);
    await screen.findByRole("heading", { name: "Pipeline set up" });

    await user.click(screen.getByRole("button", { name: "Back to pipelines" }));

    expect(screen.getByRole("heading", { name: "KYC pipelines" })).toBeInTheDocument();
  });
});
