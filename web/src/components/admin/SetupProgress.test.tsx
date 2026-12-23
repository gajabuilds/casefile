import { screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { SetupProgress } from "@/components/admin/SetupProgress";
import type { RuleReview } from "@/lib/ruleReview";
import type { RuleDrafting, SetupFailure, SetupPhase } from "@/lib/setupSteps";
import type { SourceReview } from "@/lib/sourceReview";
import { PIPELINE_ID, TRACE_ID } from "@/test/handlers";
import { renderWithProviders } from "@/test/render";
import { makeRuleReview } from "@/test/ruleReview";

type Setup = {
  phase: SetupPhase;
  failure?: SetupFailure | null;
  pipelineId?: string | null;
  review?: SourceReview | null;
  drafting?: RuleDrafting | null;
  ruleReview?: RuleReview | null;
  emptyAreas?: string[];
};

/** A review of the sources with nothing in flight, each action recorded. */
function makeReview(changes: Partial<SourceReview> = {}): SourceReview {
  return {
    isEditing: false,
    isSaving: false,
    isConfirming: false,
    saveFailure: null,
    confirmFailure: null,
    startEditing: vi.fn(),
    cancelEditing: vi.fn(),
    save: vi.fn(),
    confirm: vi.fn(),
    ...changes,
  };
}

/** Drafting the rules with nothing in flight, its start recorded. */
function makeDrafting(changes: Partial<RuleDrafting> = {}): RuleDrafting {
  return { isStarting: false, startFailure: null, start: vi.fn(), ...changes };
}

function failureWith(code: string, reason: string | null = null): SetupFailure {
  return { code, reason };
}

function renderProgress(setup: Setup) {
  const { phase, failure = null, pipelineId = null, review = null, emptyAreas = [] } = setup;
  const { drafting = null, ruleReview = null } = setup;
  const actions = {
    onRetry: vi.fn(),
    onEditRequest: vi.fn(),
    onSetUpAnother: vi.fn(),
    onBackToPipelines: vi.fn(),
  };
  const rendered = renderWithProviders(
    <SetupProgress
      phase={phase}
      elapsedSeconds={23}
      pipelineId={pipelineId}
      failure={failure}
      traceId={TRACE_ID}
      review={review}
      drafting={drafting}
      ruleReview={ruleReview}
      emptyAreas={emptyAreas}
      {...actions}
    />,
  );

  return { ...rendered, actions };
}

/** The stepper's list item for one step, found by its title as a user would read it. */
function stateOfStep(title: string) {
  const steps = screen.getAllByRole("listitem");
  const step = steps.find((item) => within(item).queryByText(title) !== null);

  if (step === undefined) {
    throw new Error(`No step called ${title}.`);
  }

  return within(step);
}

describe("SetupProgress", () => {
  it("shows the check running, with the time so far, while the engine checks the request", () => {
    renderProgress({ phase: "checking" });

    expect(screen.getByRole("heading", { name: "Checking your request" })).toBeInTheDocument();
    expect(stateOfStep("Check request").getByText("Running")).toBeInTheDocument();
    expect(stateOfStep("Research").getByText("Waiting")).toBeInTheDocument();
    expect(screen.getByRole("timer")).toHaveAccessibleName("Elapsed: 0:23");
  });

  it("shows the check done and research running while research runs in the background", () => {
    renderProgress({ phase: "researching" });

    expect(
      screen.getByRole("heading", { name: "Researching official sources" }),
    ).toBeInTheDocument();
    expect(stateOfStep("Check request").getByText("Done")).toBeInTheDocument();
    expect(stateOfStep("Research").getByText("Running")).toBeInTheDocument();
    expect(
      screen.getByText("Usually a minute or two. It carries on if you leave this page."),
    ).toBeInTheDocument();
  });

  it("keeps the review and the drafting waiting, and approval for later, while research runs", () => {
    renderProgress({ phase: "researching" });

    expect(stateOfStep("Review sources").getByText("Waiting")).toBeInTheDocument();
    expect(stateOfStep("Draft rules").getByText("Waiting")).toBeInTheDocument();
    expect(stateOfStep("Approve").getByText("Waiting")).toBeInTheDocument();
  });

  it("shows the new pipeline's id, the next step and the reference when it's done", () => {
    renderProgress({ phase: "done", pipelineId: PIPELINE_ID });

    expect(
      screen.getByRole("heading", { name: "Sources ready for your review" }),
    ).toBeInTheDocument();
    expect(screen.getByText(PIPELINE_ID)).toBeInTheDocument();
    expect(screen.getByText("Next: review the sources")).toBeInTheDocument();
    expect(screen.getByText(TRACE_ID)).toBeInTheDocument();
    expect(screen.getByRole("timer")).toHaveAccessibleName("Took: 0:23");
  });

  it("shows the engine's reason when the request isn't about KYC, with no retry", async () => {
    const reason = "This asks for a travel itinerary, not a KYC process.";
    const { user, actions } = renderProgress({
      phase: "rejected",
      failure: failureWith("request_rejected", reason),
    });

    expect(screen.getByRole("alert")).toHaveTextContent(reason);
    expect(stateOfStep("Check request").getByText("Failed")).toBeInTheDocument();
    expect(stateOfStep("Research").getByText("Skipped")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Retry|Try again/ })).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Edit request" }));

    expect(actions.onEditRequest).toHaveBeenCalledOnce();
  });

  it("fails the research step and offers to try again when research fails", async () => {
    const { user, actions } = renderProgress({
      phase: "research_failed",
      failure: failureWith("search_unavailable"),
    });

    expect(screen.getByRole("alert")).toHaveTextContent("Research didn't finish");
    expect(stateOfStep("Check request").getByText("Done")).toBeInTheDocument();
    expect(stateOfStep("Research").getByText("Failed")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Try again" }));

    expect(actions.onRetry).toHaveBeenCalledOnce();
  });

  it("fails the check and offers Retry when the AI doesn't answer the check", () => {
    renderProgress({ phase: "check_failed", failure: failureWith("upstream_failed") });

    expect(screen.getByRole("alert")).toHaveTextContent("The check didn't finish");
    expect(stateOfStep("Check request").getByText("Failed")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Retry" })).toBeInTheDocument();
  });

  it("shows a plain error with Retry when the call itself failed", () => {
    renderProgress({ phase: "interrupted", failure: failureWith("network_error") });

    expect(screen.getByRole("alert")).toHaveTextContent("Can't reach the engine");
    expect(stateOfStep("Research").getByText("Stopped")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Retry" })).toBeInTheDocument();
  });

  it("offers only Edit request, and no clock, when there is no retry and no known time", () => {
    renderWithProviders(
      <SetupProgress
        phase="research_failed"
        elapsedSeconds={null}
        pipelineId={PIPELINE_ID}
        failure={failureWith("ai_unavailable")}
        traceId={null}
        review={null}
        drafting={null}
        ruleReview={null}
        emptyAreas={[]}
        onRetry={null}
        onEditRequest={vi.fn()}
        onSetUpAnother={vi.fn()}
        onBackToPipelines={vi.fn()}
      />,
    );

    expect(screen.getByRole("alert")).toHaveTextContent("Research didn't finish");
    expect(screen.queryByRole("button", { name: /Retry|Try again/ })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Edit request" })).toBeInTheDocument();
    expect(screen.queryByRole("timer")).not.toBeInTheDocument();
  });

  it("offers to confirm or edit the sources once they are ready, not to edit the request", async () => {
    const review = makeReview();
    const { user } = renderProgress({ phase: "done", pipelineId: PIPELINE_ID, review });

    await user.click(screen.getByRole("button", { name: "Confirm sources" }));
    await user.click(screen.getByRole("button", { name: "Edit sources" }));

    expect(review.confirm).toHaveBeenCalledOnce();
    expect(review.startEditing).toHaveBeenCalledOnce();
    expect(stateOfStep("Review sources").getByText("Your turn")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Edit request" })).not.toBeInTheDocument();
  });

  it("names the areas with no page, and won't confirm until they get one or go", () => {
    const review = makeReview();
    renderProgress({ phase: "done", pipelineId: PIPELINE_ID, review, emptyAreas: ["address"] });

    expect(screen.getByText(/No official page found for Address/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Confirm sources" })).toBeDisabled();
  });

  it("hides the review buttons while the admin edits the sources", () => {
    const review = makeReview({ isEditing: true });
    renderProgress({ phase: "done", pipelineId: PIPELINE_ID, review });

    expect(screen.getByText("Editing the sources")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Confirm sources" })).not.toBeInTheDocument();
  });

  it("says why confirming failed, in the engine's words when it gave a reason", () => {
    const confirmFailure = failureWith("request_rejected", "address has no page");
    const review = makeReview({ confirmFailure });
    renderProgress({ phase: "done", pipelineId: PIPELINE_ID, review });

    expect(screen.getByRole("alert")).toHaveTextContent("The sources weren't accepted");
    expect(screen.getByRole("alert")).toHaveTextContent("address has no page");
  });

  it("shows the pages saving in the background, with the review done", () => {
    renderProgress({ phase: "saving", pipelineId: PIPELINE_ID, review: makeReview() });

    expect(screen.getByRole("heading", { name: "Saving the pages" })).toBeInTheDocument();
    expect(stateOfStep("Review sources").getByText("Done")).toBeInTheDocument();
    expect(stateOfStep("Save pages").getByText("Running")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Confirm sources" })).not.toBeInTheDocument();
  });

  it("shows the requirements being found in the background, with the pages saved", () => {
    renderProgress({ phase: "extracting", pipelineId: PIPELINE_ID, review: makeReview() });

    expect(screen.getByRole("heading", { name: "Finding the requirements" })).toBeInTheDocument();
    expect(stateOfStep("Save pages").getByText("Done")).toBeInTheDocument();
    expect(stateOfStep("Find requirements").getByText("Running")).toBeInTheDocument();
  });

  it("shows the requirements ready, with nothing left to review", () => {
    renderProgress({ phase: "extracted", pipelineId: PIPELINE_ID, review: makeReview() });

    expect(screen.getByRole("heading", { name: "Requirements ready" })).toBeInTheDocument();
    expect(stateOfStep("Find requirements").getByText("Done")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Edit sources" })).not.toBeInTheDocument();
  });

  it("says why the requirements weren't listed, and hands the review back to the admin", () => {
    const failure = failureWith("ai_unavailable");
    renderProgress({
      phase: "extract_failed",
      pipelineId: PIPELINE_ID,
      review: makeReview(),
      failure,
    });

    expect(
      screen.getByRole("heading", { name: "Requirements not listed yet" }),
    ).toBeInTheDocument();
    expect(screen.getByText("The requirements weren't listed")).toBeInTheDocument();
    expect(stateOfStep("Find requirements").getByText("Failed")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Confirm sources" })).toBeEnabled();
  });

  it("says why the pages weren't saved, and hands the review back to the admin", () => {
    const failure = failureWith("pages_blocked");
    renderProgress({
      phase: "save_failed",
      pipelineId: PIPELINE_ID,
      review: makeReview(),
      failure,
    });

    expect(screen.getByRole("heading", { name: "Pages not saved yet" })).toBeInTheDocument();
    expect(screen.getByText("Some pages couldn't be saved")).toBeInTheDocument();
    expect(stateOfStep("Save pages").getByText("Failed")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Confirm sources" })).toBeEnabled();
  });

  it("offers to draft the rules for requirements listed before drafting ran by itself", async () => {
    const drafting = makeDrafting();
    const { user } = renderProgress({ phase: "extracted", pipelineId: PIPELINE_ID, drafting });

    await user.click(screen.getByRole("button", { name: "Draft rules" }));

    expect(screen.getByText("Next: draft the rules")).toBeInTheDocument();
    expect(stateOfStep("Draft rules").getByText("Your turn")).toBeInTheDocument();
    expect(drafting.start).toHaveBeenCalledOnce();
  });

  it("holds the button while drafting starts, and says why when it doesn't", () => {
    const startFailure = failureWith("conflict");
    const drafting = makeDrafting({ isStarting: true, startFailure });
    renderProgress({ phase: "extracted", pipelineId: PIPELINE_ID, drafting });

    expect(screen.getByRole("button", { name: "Starting…" })).toBeDisabled();
    expect(screen.getByText("This pipeline changed")).toBeInTheDocument();
  });

  it("shows the rules being drafted in the background, with nothing to click", () => {
    renderProgress({ phase: "drafting", pipelineId: PIPELINE_ID, drafting: makeDrafting() });

    expect(screen.getByRole("heading", { name: "Drafting the rules" })).toBeInTheDocument();
    expect(stateOfStep("Find requirements").getByText("Done")).toBeInTheDocument();
    expect(stateOfStep("Draft rules").getByText("Running")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Draft rules" })).not.toBeInTheDocument();
  });

  it("says why drafting stopped, and offers to draft the rules again", () => {
    const failure = failureWith("ai_unavailable");
    const drafting = makeDrafting();
    renderProgress({ phase: "draft_failed", pipelineId: PIPELINE_ID, failure, drafting });

    expect(screen.getByRole("heading", { name: "Rules not drafted yet" })).toBeInTheDocument();
    expect(screen.getByText("The rules weren't drafted")).toBeInTheDocument();
    expect(stateOfStep("Draft rules").getByText("Failed")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Draft again" })).toBeEnabled();
  });

  it("shows the rules drafted, with nothing left to draft and the approval up to the admin", () => {
    const ruleReview = makeRuleReview();
    renderProgress({ phase: "drafted", pipelineId: PIPELINE_ID, ruleReview });

    expect(screen.getByRole("heading", { name: "Rules drafted" })).toBeInTheDocument();
    expect(stateOfStep("Draft rules").getByText("Done")).toBeInTheDocument();
    expect(stateOfStep("Approve").getByText("Your turn")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Approve pipeline" })).toBeEnabled();
    expect(screen.queryByRole("button", { name: /Draft/ })).not.toBeInTheDocument();
  });

  it("shows an approved pipeline with every step done and nothing left to approve", () => {
    const ruleReview = makeRuleReview({ approvedAt: "2026-12-21T12:00:00Z" });
    renderProgress({ phase: "approved", pipelineId: PIPELINE_ID, ruleReview });

    expect(screen.getByRole("heading", { name: "Pipeline approved" })).toBeInTheDocument();
    expect(stateOfStep("Approve").getByText("Done")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Approve|Edit/ })).not.toBeInTheDocument();
  });
});
