import { screen, waitFor, within } from "@testing-library/react";
import type { UserEvent } from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { type PipelineFormValues, toPipelineFormValues } from "@/lib/pipelineForm";
import { AdminPage } from "@/pages/AdminPage";
import {
  listAnswers,
  listNeverAnswers,
  listSpecimens,
  PIPELINE_ID,
  researchRecords,
  setupAnswers,
  setupNeverAnswers,
  setupRecords,
  setupUnreachable,
  SPECIMEN_PIPELINE,
  TRACE_ID,
} from "@/test/handlers";
import { renderWithProviders } from "@/test/render";
import { server } from "@/test/server";

/** The Pipelines page as App shows it, with each way out recorded. */
function renderPage(
  draft: PipelineFormValues | null = null,
  editingPipelineId: string | null = null,
) {
  const actions = { onPipelineCreated: vi.fn(), onOpenPipeline: vi.fn() };
  const rendered = renderWithProviders(
    <AdminPage draft={draft} editingPipelineId={editingPipelineId} {...actions} />,
  );

  return { ...rendered, actions };
}

/** Start from the Saudi investment account example, once the list has loaded, and send it. */
async function submitExample(user: UserEvent) {
  await user.click(await screen.findByRole("button", { name: /Investment account/ }));
  await user.click(screen.getByRole("button", { name: "Set up pipeline" }));
}

describe("AdminPage", () => {
  it("shows placeholder rows while the list of pipelines loads", () => {
    server.use(listNeverAnswers());

    renderPage();

    expect(screen.getByRole("heading", { name: "KYC pipelines" })).toBeInTheDocument();
    expect(screen.getByRole("status", { name: "Loading pipelines" })).toBeInTheDocument();
  });

  it("shows a plain error with Retry when the list can't load, and loads it again", async () => {
    server.use(listAnswers(500, { detail: "Internal Server Error" }));
    const { user } = renderPage();
    expect(await screen.findByRole("alert")).toHaveTextContent("The engine hit a problem");
    expect(screen.getByText(TRACE_ID)).toBeInTheDocument();

    server.resetHandlers();
    await user.click(screen.getByRole("button", { name: "Retry" }));

    expect(
      await screen.findByRole("heading", { name: "Set up your first KYC process" }),
    ).toBeInTheDocument();
  });

  it("shows the welcome card while there are no pipelines yet", async () => {
    renderPage();

    expect(
      await screen.findByRole("heading", { name: "Set up your first KYC process" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "New pipeline" })).toBeInTheDocument();
  });

  it("lists every pipeline with where it stands", async () => {
    server.use(listSpecimens());

    renderPage();

    const list = await screen.findByRole("list", { name: "Pipelines" });
    const rows = within(list).getAllByRole("link");
    expect(rows).toHaveLength(3);
    expect(rows[0]).toHaveTextContent(/Digital wallet · Individual · Singapore.*Researching/);
    expect(rows[1]).toHaveTextContent(/Investment account.*Sources ready/);
    expect(rows[2]).toHaveTextContent(/Remittance.*Failed/);
    expect(screen.queryByRole("heading", { name: "Set up your first KYC process" })).toBeNull();
  });

  it("opens a pipeline from the list", async () => {
    server.use(listSpecimens());
    const { user, actions } = renderPage();

    await user.click(await screen.findByRole("link", { name: /Investment account/ }));

    expect(actions.onOpenPipeline).toHaveBeenCalledWith(PIPELINE_ID);
  });

  it("starts a new pipeline from beside the list", async () => {
    server.use(listSpecimens());
    const { user } = renderPage();

    await user.click(await screen.findByRole("button", { name: "New pipeline" }));

    expect(screen.getByRole("heading", { name: "New KYC pipeline" })).toBeInTheDocument();
    expect(screen.getByLabelText("Country")).toHaveValue("");
  });

  it("opens an empty form for a new pipeline", async () => {
    const { user } = renderPage();

    await user.click(await screen.findByRole("button", { name: "New pipeline" }));

    expect(screen.getByRole("heading", { name: "New KYC pipeline" })).toBeInTheDocument();
    expect(screen.getByLabelText("Country")).toHaveValue("");
  });

  it("fills the form from an example", async () => {
    const { user } = renderPage();

    await user.click(await screen.findByRole("button", { name: /Remittance/ }));

    expect(screen.getByLabelText("Country")).toHaveValue("United Arab Emirates");
    expect(screen.getByLabelText("Product")).toHaveValue("Remittance");
  });

  it("opens the form filled in when it starts from a request sent back to edit", () => {
    renderPage({
      country: "Saudi Arabia",
      customer: "Individual",
      product: "Investment account",
      instruction: "Check identity and address.",
      sources: "",
    });

    expect(screen.getByRole("heading", { name: "New KYC pipeline" })).toBeInTheDocument();
    expect(screen.getByLabelText("Country")).toHaveValue("Saudi Arabia");
    expect(screen.getByLabelText("Product")).toHaveValue("Investment account");
  });

  it("shows the check running, beside the request, while the engine checks it", async () => {
    server.use(setupNeverAnswers());
    const { user } = renderPage();

    await submitExample(user);

    expect(
      await screen.findByRole("heading", { name: "Checking your request" }),
    ).toBeInTheDocument();
    expect(screen.getAllByText("Running")).toHaveLength(1);
    expect(screen.getByRole("timer")).toHaveAccessibleName(/Elapsed: 0:0\d/);
    expect(screen.queryByRole("button", { name: "Pipelines" })).not.toBeInTheDocument();
    const summary = screen.getByRole("region", { name: "Your request" });
    expect(within(summary).getByText("Saudi Arabia")).toBeInTheDocument();
  });

  it("hands the new pipeline over, with its reference, once the engine accepts it", async () => {
    const { user, actions } = renderPage();

    await submitExample(user);

    await waitFor(() => {
      expect(actions.onPipelineCreated).toHaveBeenCalledWith(PIPELINE_ID, TRACE_ID);
    });
  });

  it("sends the request trimmed, with the sources split into links", async () => {
    const received: unknown[] = [];
    server.use(setupRecords((body) => received.push(body)));
    const { user, actions } = renderPage();
    await user.click(await screen.findByRole("button", { name: /Investment account/ }));

    await user.type(screen.getByLabelText(/Sources/), "  https://www.sama.gov.sa/en-US/Laws  ");
    await user.click(screen.getByRole("button", { name: "Set up pipeline" }));

    await waitFor(() => {
      expect(actions.onPipelineCreated).toHaveBeenCalledOnce();
    });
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

  it("shows why a request isn't about KYC, and keeps what was typed for editing", async () => {
    const reason = "This asks for a travel itinerary, not a KYC process.";
    server.use(setupAnswers(422, { detail: reason }));
    const { user, actions } = renderPage();

    await submitExample(user);

    expect(await screen.findByText(reason)).toBeInTheDocument();
    expect(screen.getByText(TRACE_ID)).toBeInTheDocument();
    expect(actions.onPipelineCreated).not.toHaveBeenCalled();

    await user.click(screen.getByRole("button", { name: "Edit request" }));

    expect(screen.getByLabelText("Country")).toHaveValue("Saudi Arabia");
  });

  it("goes back to the form with the fields the engine turned down", async () => {
    const detail = [{ type: "string_too_short", loc: ["body", "product"], msg: "Too short" }];
    server.use(setupAnswers(422, { detail }));
    const { user } = renderPage();

    await submitExample(user);

    expect(await screen.findByRole("alert")).toHaveTextContent("Some fields weren't accepted");
    expect(screen.getByLabelText("Product")).toHaveAccessibleDescription(
      "Enter the product, such as an investment account.",
    );
  });

  it("fails the check on a bad gateway, and retries", async () => {
    server.use(setupAnswers(502, { detail: "step 1: no answer within 15 seconds" }));
    const { user, actions } = renderPage();
    await submitExample(user);
    expect(await screen.findByRole("alert")).toHaveTextContent("The check didn't finish");

    server.resetHandlers();
    await user.click(screen.getByRole("button", { name: "Retry" }));

    await waitFor(() => {
      expect(actions.onPipelineCreated).toHaveBeenCalledWith(PIPELINE_ID, TRACE_ID);
    });
  });

  it("shows a plain error with Retry when the engine fails", async () => {
    server.use(setupAnswers(500, { detail: "Internal Server Error" }));
    const { user } = renderPage();

    await submitExample(user);

    expect(await screen.findByRole("alert")).toHaveTextContent("The engine hit a problem");
    expect(screen.getByRole("button", { name: "Retry" })).toBeInTheDocument();
  });

  it("shows a plain error with Retry, and no reference, when the engine can't be reached", async () => {
    server.use(setupUnreachable());
    const { user } = renderPage();

    await submitExample(user);

    expect(await screen.findByRole("alert")).toHaveTextContent("Can't reach the engine");
    expect(screen.getByRole("button", { name: "Retry" })).toBeInTheDocument();
    expect(screen.queryByText(/Reference:/)).not.toBeInTheDocument();
  });

  it("goes back to the list from a check that failed", async () => {
    server.use(setupAnswers(500, { detail: "Internal Server Error" }));
    const { user } = renderPage();
    await submitExample(user);
    await screen.findByRole("alert");

    await user.click(screen.getByRole("button", { name: "Pipelines" }));

    expect(
      await screen.findByRole("heading", { name: "Set up your first KYC process" }),
    ).toBeInTheDocument();
  });

  it("sends an edited request to research its own pipeline again", async () => {
    const paths: string[] = [];
    server.use(
      researchRecords((path) => {
        paths.push(path);
      }),
    );
    const { user, actions } = renderPage(toPipelineFormValues(SPECIMEN_PIPELINE), PIPELINE_ID);
    expect(screen.getByRole("heading", { name: "Edit request" })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Check and research again" }));

    await waitFor(() => {
      expect(actions.onPipelineCreated).toHaveBeenCalledWith(PIPELINE_ID, TRACE_ID);
    });
    expect(paths).toEqual([`/api/v1/pipelines/${PIPELINE_ID}/research`]);
  });

  it("goes back to the pipeline it edits, not to the list", async () => {
    const { user, actions } = renderPage(toPipelineFormValues(SPECIMEN_PIPELINE), PIPELINE_ID);

    await user.click(screen.getByRole("button", { name: "KYC pipeline" }));

    expect(actions.onOpenPipeline).toHaveBeenCalledWith(PIPELINE_ID);
  });
});
