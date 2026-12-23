import { act, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { POLL_INTERVAL_MS } from "@/hooks/usePipeline";
import { PipelinePage } from "@/pages/PipelinePage";
import {
  approvalAnswers,
  APPROVED_PIPELINE,
  BLOCKED_PIPELINE,
  DRAFTED_PIPELINE,
  pagesReadOnceConfirmed,
  PIPELINE_ID,
  pipelineAnswers,
  pipelineFailed,
  pipelineMissing,
  pipelineNeverAnswers,
  pipelineResearching,
  pipelineResearchingOnce,
  researchAnswers,
  researchFailedUntilTriedAgain,
  reviewRecords,
  ruleEditsRecord,
  rulesDraftedOnceStarted,
  SPECIMEN_PIPELINE,
  SPECIMEN_REQUIREMENT,
  SPECIMEN_RESEARCH,
  SPECIMEN_RULE,
  SPECIMEN_RULE_SET,
  TRACE_ID,
} from "@/test/handlers";
import { renderWithProviders } from "@/test/render";
import { server } from "@/test/server";

// A page the admin adds to the specimen's only area.
const ADDED_URL = "https://www.sama.gov.sa/en/specimen-funds-rules";

/** The specimen pipeline's page, as App shows it, with each way out recorded. */
function renderPage(traceId: string | null = null) {
  const actions = { onBack: vi.fn(), onEditRequest: vi.fn(), onSetUpAnother: vi.fn() };
  const rendered = renderWithProviders(
    <PipelinePage
      pipelineId={PIPELINE_ID}
      traceId={traceId}
      researchStartedAt={null}
      {...actions}
    />,
  );

  return { ...rendered, actions };
}

afterEach(() => {
  vi.useRealTimers();
});

describe("PipelinePage", () => {
  it("shows placeholder rows, with the way back, while the pipeline loads", () => {
    server.use(pipelineNeverAnswers());

    renderPage();

    expect(screen.getByRole("status", { name: "Loading the pipeline" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Pipelines" })).toBeInTheDocument();
  });

  it("shows a plain error with Retry when the pipeline can't load, and loads it again", async () => {
    server.use(pipelineAnswers(500, { detail: "Internal Server Error" }));
    const { user } = renderPage();
    expect(await screen.findByRole("alert")).toHaveTextContent("The engine hit a problem");

    server.resetHandlers();
    await user.click(screen.getByRole("button", { name: "Retry" }));

    expect(
      await screen.findByRole("heading", { name: "Sources ready for your review" }),
    ).toBeInTheDocument();
  });

  it("says a pipeline that doesn't exist doesn't, with the way back and no Retry", async () => {
    server.use(pipelineMissing());
    const { user, actions } = renderPage();

    expect(await screen.findByRole("alert")).toHaveTextContent("This pipeline doesn't exist");
    expect(screen.queryByRole("button", { name: "Retry" })).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Pipelines" }));

    expect(actions.onBack).toHaveBeenCalledOnce();
  });

  it("shows no findings while research still runs", async () => {
    server.use(pipelineResearching());

    renderPage();

    expect(
      await screen.findByRole("heading", { name: "Researching official sources" }),
    ).toBeInTheDocument();
    expect(screen.getAllByText("Done")).toHaveLength(1);
    expect(screen.getAllByText("Running")).toHaveLength(1);
    expect(screen.getByRole("timer")).toHaveAccessibleName(/^Elapsed: /);
    expect(screen.queryByRole("region", { name: "What research found" })).not.toBeInTheDocument();
  });

  it("shows the pipeline's request, its id and what research found once its sources are ready", async () => {
    renderPage();

    expect(
      await screen.findByRole("heading", { name: "Sources ready for your review" }),
    ).toBeInTheDocument();
    expect(screen.getByText(PIPELINE_ID)).toBeInTheDocument();
    const summary = screen.getByRole("region", { name: "Your request" });
    expect(within(summary).getAllByText(SPECIMEN_PIPELINE.instruction)).not.toHaveLength(0);
    expect(within(summary).getByText(SPECIMEN_RESEARCH.intent.summary)).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "What research found" })).toBeInTheDocument();
  });

  it("shows the reference only when the pipeline was just created in this tab", async () => {
    renderPage(TRACE_ID);

    await screen.findByRole("heading", { name: "Sources ready for your review" });

    expect(screen.getByText(TRACE_ID)).toBeInTheDocument();
  });

  it("shows no reference and no clock for a pipeline opened after its research ended", async () => {
    renderPage();

    await screen.findByRole("heading", { name: "Sources ready for your review" });

    expect(screen.queryByText(/Reference:/)).not.toBeInTheDocument();
    expect(screen.queryByRole("timer")).not.toBeInTheDocument();
  });

  it("keeps asking while research runs, and shows the result once it's done", async () => {
    // Only the polling interval is faked, so the next ask comes without waiting two seconds.
    vi.useFakeTimers({ toFake: ["setInterval", "clearInterval"] });
    server.use(pipelineResearchingOnce());
    renderPage();
    await screen.findByRole("heading", { name: "Researching official sources" });

    await act(() => vi.advanceTimersByTimeAsync(POLL_INTERVAL_MS));

    expect(
      await screen.findByRole("heading", { name: "Sources ready for your review" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("timer")).toHaveAccessibleName(/^Took: /);
  });

  it("shows why research failed, with Try again, and sends the request back to edit", async () => {
    server.use(pipelineFailed("search_unavailable"));
    const { user, actions } = renderPage();

    expect(await screen.findByRole("alert")).toHaveTextContent("Research didn't finish");
    expect(screen.getByRole("button", { name: "Try again" })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Edit request" }));

    expect(actions.onEditRequest).toHaveBeenCalledWith({
      country: SPECIMEN_PIPELINE.country,
      customer: SPECIMEN_PIPELINE.customer,
      product: SPECIMEN_PIPELINE.product,
      instruction: SPECIMEN_PIPELINE.instruction,
      sources: "",
    });
  });

  it("tries a failed research again with the saved request, and follows the new research", async () => {
    const bodies: unknown[] = [];
    server.use(
      ...researchFailedUntilTriedAgain("search_unavailable", (body) => {
        bodies.push(body);
      }),
    );
    const { user } = renderPage();
    await screen.findByRole("alert");

    await user.click(screen.getByRole("button", { name: "Try again" }));

    expect(
      await screen.findByRole("heading", { name: "Researching official sources" }),
    ).toBeInTheDocument();
    expect(bodies).toEqual([
      {
        country: SPECIMEN_PIPELINE.country,
        customer: SPECIMEN_PIPELINE.customer,
        product: SPECIMEN_PIPELINE.product,
        instruction: SPECIMEN_PIPELINE.instruction,
        sources: [],
      },
    ]);
  });

  it("says research is already running when the engine refuses to start it again", async () => {
    server.use(pipelineFailed("interrupted"), researchAnswers(409, { detail: "still running" }));
    const { user } = renderPage();
    await screen.findByRole("alert");

    await user.click(screen.getByRole("button", { name: "Try again" }));

    expect(await screen.findByText("Research is already running")).toBeInTheDocument();
  });

  it("offers to edit or confirm the sources once they are ready, not to edit the request", async () => {
    renderPage();
    await screen.findByRole("heading", { name: "Sources ready for your review" });

    expect(screen.getByRole("button", { name: "Edit sources" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Confirm sources" })).toBeEnabled();
    expect(screen.queryByRole("button", { name: "Edit request" })).not.toBeInTheDocument();
  });

  it("edits the sources, saves them, and shows what research found as saved", async () => {
    const bodies: unknown[] = [];
    server.use(
      reviewRecords((body) => {
        bodies.push(body);
      }),
    );
    const { user } = renderPage();
    await user.click(await screen.findByRole("button", { name: "Edit sources" }));

    await user.type(screen.getByLabelText("Add a page to Source of funds"), ADDED_URL);
    await user.click(screen.getByRole("button", { name: "Add" }));
    await user.click(screen.getByRole("button", { name: "Save changes" }));

    expect(await screen.findByRole("region", { name: "What research found" })).toBeInTheDocument();
    const sourceUrls = [SPECIMEN_RESEARCH.areas[0]?.sources[0]?.url, ADDED_URL];
    expect(bodies).toEqual([
      {
        summary: SPECIMEN_RESEARCH.intent.summary,
        areas: [{ area: "source_of_funds", sourceUrls }],
      },
    ]);
  });

  it("confirms the sources, then shows the requirements and rules with no other click", async () => {
    // Only the polling interval is faked, so the next ask comes without waiting two seconds.
    vi.useFakeTimers({ toFake: ["setInterval", "clearInterval"] });
    server.use(...pagesReadOnceConfirmed());
    const { user } = renderPage();

    await user.click(await screen.findByRole("button", { name: "Confirm sources" }));
    expect(await screen.findByRole("heading", { name: "Saving the pages" })).toBeInTheDocument();
    await act(() => vi.advanceTimersByTimeAsync(POLL_INTERVAL_MS));

    expect(await screen.findByRole("heading", { name: "Rules drafted" })).toBeInTheDocument();
    expect(screen.getByText("Saved")).toBeInTheDocument();
    const requirements = screen.getByRole("list", { name: "Requirements for Source of funds" });
    expect(within(requirements).getByText(SPECIMEN_REQUIREMENT.description)).toBeInTheDocument();
    const rules = screen.getByRole("list", { name: "Rules on Bank statement" });
    expect(within(rules).getByText(SPECIMEN_RULE.description)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Edit sources" })).not.toBeInTheDocument();
  });

  it("hands back a page that couldn't be saved, saying why, to confirm again", async () => {
    vi.useFakeTimers({ toFake: ["setInterval", "clearInterval"] });
    server.use(...pagesReadOnceConfirmed(BLOCKED_PIPELINE));
    const { user } = renderPage();

    await user.click(await screen.findByRole("button", { name: "Confirm sources" }));
    await act(() => vi.advanceTimersByTimeAsync(POLL_INTERVAL_MS));

    expect(await screen.findByRole("heading", { name: "Pages not saved yet" })).toBeInTheDocument();
    expect(screen.getByText("Couldn't save")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Confirm sources" })).toBeEnabled();
  });

  it("drafts the rules again after drafting stopped, and shows them by area", async () => {
    vi.useFakeTimers({ toFake: ["setInterval", "clearInterval"] });
    server.use(...rulesDraftedOnceStarted());
    const { user } = renderPage();

    await user.click(await screen.findByRole("button", { name: "Draft again" }));
    expect(await screen.findByRole("heading", { name: "Drafting the rules" })).toBeInTheDocument();
    await act(() => vi.advanceTimersByTimeAsync(POLL_INTERVAL_MS));

    expect(
      await screen.findByRole("heading", { name: "What Casefile checks" }),
    ).toBeInTheDocument();
    const rules = screen.getByRole("list", { name: "Rules on Bank statement" });
    expect(within(rules).getByText(SPECIMEN_RULE.description)).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "What research found" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Draft again" })).not.toBeInTheDocument();
  });

  it("edits a drafted rule's number, saves it, and shows the rules as saved", async () => {
    const bodies: unknown[] = [];
    const edited = { ...SPECIMEN_RULE, description: "Bank statement is at most 60 days old" };
    server.use(
      pipelineAnswers(200, DRAFTED_PIPELINE),
      ruleEditsRecord(
        (body) => {
          bodies.push(body);
        },
        { ...SPECIMEN_RULE_SET, rules: [{ ...edited, maxAgeDays: 60 }] },
      ),
    );
    const { user } = renderPage();
    await user.click(await screen.findByRole("button", { name: "Edit rules" }));

    const days = screen.getByLabelText(/Days old, at most/);
    await user.clear(days);
    await user.type(days, "60");
    const scrollTo = vi.spyOn(window, "scrollTo");
    await user.click(screen.getByRole("button", { name: "Save changes" }));

    expect(await screen.findByText(edited.description)).toBeInTheDocument();
    expect(scrollTo).toHaveBeenCalledWith({ top: 0 });
    expect(screen.getByText("Must be at most 60 days old")).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Edit rules" })).not.toBeInTheDocument();
    expect(bodies).toEqual([
      {
        rules: [{ ruleId: SPECIMEN_RULE.ruleId, maxAgeDays: 60, tolerancePercent: null }],
        documents: [{ name: "bank_statement", onlyFor: null }],
      },
    ]);
  });

  it("approves the rules after asking once more, then shows them locked", async () => {
    server.use(pipelineAnswers(200, DRAFTED_PIPELINE));
    const { user } = renderPage();

    await user.click(await screen.findByRole("button", { name: "Approve pipeline" }));
    expect(screen.getByText("Approve 1 rule?")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Yes, approve" }));

    expect(await screen.findByRole("heading", { name: "Pipeline approved" })).toBeInTheDocument();
    expect(screen.getByRole("list", { name: "Rules on Bank statement" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Edit rules" })).not.toBeInTheDocument();
  });

  it("says why when the engine won't approve, and keeps the rules a draft", async () => {
    server.use(
      pipelineAnswers(200, DRAFTED_PIPELINE),
      approvalAnswers(409, { detail: "its rules aren't waiting for approval" }),
    );
    const { user } = renderPage();

    await user.click(await screen.findByRole("button", { name: "Approve pipeline" }));
    await user.click(screen.getByRole("button", { name: "Yes, approve" }));

    expect(await screen.findByText("This pipeline changed")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Rules drafted" })).toBeInTheDocument();
  });

  it("opens an approved pipeline with its rules and requirements, and nothing to edit", async () => {
    server.use(pipelineAnswers(200, APPROVED_PIPELINE));
    renderPage();

    expect(await screen.findByRole("heading", { name: "Pipeline approved" })).toBeInTheDocument();
    const requirements = screen.getByRole("list", { name: "Requirements for Source of funds" });
    expect(within(requirements).getByText(SPECIMEN_REQUIREMENT.description)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Edit|Approve/ })).not.toBeInTheDocument();
  });

  it("sets up another pipeline, or goes back to the list, from a finished setup", async () => {
    const { user, actions } = renderPage();
    await screen.findByRole("heading", { name: "Sources ready for your review" });

    await user.click(screen.getByRole("button", { name: "Set up another pipeline" }));
    await user.click(screen.getByRole("button", { name: "Back to pipelines" }));

    expect(actions.onSetUpAnother).toHaveBeenCalledOnce();
    expect(actions.onBack).toHaveBeenCalledOnce();
  });
});
